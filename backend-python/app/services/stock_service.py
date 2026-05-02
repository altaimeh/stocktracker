import yfinance as yf
import pandas as pd
import numpy as np
import json
import redis
import logging
from datetime import datetime
from typing import Optional, List, Dict, Any
from app.config import settings

logger = logging.getLogger(__name__)

# ── yfinance session (curl_cffi browser impersonation) ────────────────
# Yahoo Finance increasingly blocks plain-Python clients. Using
# curl_cffi to impersonate a real Chrome browser dramatically improves
# reliability. Without this, yfinance.history() returns empty frames.
_YF_SESSION = None
try:
    from curl_cffi import requests as _curl_requests
    _YF_SESSION = _curl_requests.Session(impersonate="chrome")
    logger.info("yfinance using curl_cffi (Chrome impersonation)")
except Exception as e:
    logger.warning(f"curl_cffi unavailable ({e}); falling back to default session")


def _ticker(symbol: str) -> "yf.Ticker":
    """Build a yfinance Ticker with our shared browser-impersonating session."""
    if _YF_SESSION is not None:
        return yf.Ticker(symbol, session=_YF_SESSION)
    return yf.Ticker(symbol)


# ── Redis cache (optional) ────────────────────────────────────────────
try:
    redis_client = redis.from_url(settings.redis_url, decode_responses=True, socket_connect_timeout=2)
    redis_client.ping()
    logger.info("Redis connected")
except Exception as e:
    logger.warning(f"Redis unavailable ({e}), running without cache")
    redis_client = None


def _cache_get(key: str) -> Optional[Any]:
    if not redis_client:
        return None
    try:
        val = redis_client.get(key)
        return json.loads(val) if val else None
    except Exception:
        return None


def _cache_set(key: str, value: Any, ttl: int = 300):
    if not redis_client:
        return
    try:
        redis_client.setex(key, ttl, json.dumps(value, default=str))
    except Exception:
        pass


PERIOD_MAP = {
    "1W":  ("7d",  "1d"),
    "1M":  ("1mo", "1d"),
    "3M":  ("3mo", "1d"),
    "YTD": ("ytd", "1d"),
    "1Y":  ("1y",  "1d"),
    "5Y":  ("5y",  "1wk"),
}


def _safe_float(val) -> Optional[float]:
    """Convert a value to float, returning None if not possible."""
    try:
        f = float(val)
        if pd.isna(f) or not np.isfinite(f):
            return None
        return f
    except (TypeError, ValueError):
        return None


def _safe_int(val) -> Optional[int]:
    try:
        f = float(val)
        if pd.isna(f):
            return None
        return int(f)
    except (TypeError, ValueError):
        return None


# ── Current Price ─────────────────────────────────────────────────────
def get_current_price(symbol: str) -> Dict:
    cached = _cache_get(f"price:{symbol}")
    if cached:
        return cached

    try:
        ticker = _ticker(symbol)

        # Use history as primary source — more reliable than fast_info
        hist = ticker.history(period="5d", interval="1d", auto_adjust=True)

        if hist.empty:
            raise ValueError(f"No price data returned for {symbol}")

        closes = hist["Close"].dropna()
        if len(closes) == 0:
            raise ValueError(f"No close prices for {symbol}")

        price = _safe_float(closes.iloc[-1])
        prev_close = _safe_float(closes.iloc[-2]) if len(closes) >= 2 else price

        change = None
        change_pct = None
        if price is not None and prev_close is not None and prev_close != 0:
            change = round(price - prev_close, 4)
            change_pct = round((change / prev_close) * 100, 4)

        volume = None
        if "Volume" in hist.columns:
            v = hist["Volume"].dropna()
            if len(v) > 0:
                volume = _safe_int(v.iloc[-1])

        result = {
            "symbol": symbol,
            "price": round(price, 4) if price is not None else None,
            "prev_close": round(prev_close, 4) if prev_close is not None else None,
            "change": change,
            "change_pct": change_pct,
            "volume": volume,
            "timestamp": datetime.utcnow().isoformat(),
        }

        _cache_set(f"price:{symbol}", result, settings.cache_ttl_seconds)
        return result

    except Exception as e:
        logger.error(f"get_current_price({symbol}): {e}")
        raise RuntimeError(f"Could not fetch price for {symbol}: {e}")


# ── Batch Prices ──────────────────────────────────────────────────────
def get_batch_prices(symbols: List[str]) -> List[Dict]:
    results = []
    uncached = []

    for symbol in symbols:
        cached = _cache_get(f"price:{symbol}")
        if cached:
            results.append(cached)
        else:
            uncached.append(symbol)

    # Fetch each uncached symbol individually — more reliable than yf.download multi-ticker
    for symbol in uncached:
        try:
            result = get_current_price(symbol)
            results.append(result)
        except Exception as e:
            logger.warning(f"Batch: skipping {symbol}: {e}")
            results.append({"symbol": symbol, "price": None, "change": None, "change_pct": None})

    return results


# ── Historical OHLCV ──────────────────────────────────────────────────
def get_historical_data(symbol: str, period: str = "1M") -> Dict:
    cached = _cache_get(f"hist:{symbol}:{period}")
    if cached:
        return cached

    try:
        yf_period, interval = PERIOD_MAP.get(period, ("1mo", "1d"))
        ticker = _ticker(symbol)

        if period == "YTD":
            start = datetime(datetime.now().year, 1, 1)
            hist = ticker.history(start=start, interval=interval, auto_adjust=True)
        else:
            hist = ticker.history(period=yf_period, interval=interval, auto_adjust=True)

        if hist.empty:
            raise ValueError(f"No historical data for {symbol} ({period})")

        hist = hist.reset_index()

        candles = []
        for _, row in hist.iterrows():
            dt = row.get("Date") or row.get("Datetime")
            if dt is None:
                continue

            # Normalise timezone-aware timestamps
            if hasattr(dt, "to_pydatetime"):
                dt = dt.to_pydatetime()
            if hasattr(dt, "tzinfo") and dt.tzinfo is not None:
                dt = dt.replace(tzinfo=None)

            date_str = dt.strftime("%Y-%m-%d") if hasattr(dt, "strftime") else str(dt)[:10]

            close = _safe_float(row.get("Close"))
            if close is None:
                continue  # skip rows with no close

            candles.append({
                "date":   date_str,
                "open":   _safe_float(row.get("Open")),
                "high":   _safe_float(row.get("High")),
                "low":    _safe_float(row.get("Low")),
                "close":  close,
                "volume": _safe_int(row.get("Volume")),
            })

        if not candles:
            raise ValueError(f"No valid candles parsed for {symbol}")

        # Remove duplicate dates (keep last)
        seen = {}
        for c in candles:
            seen[c["date"]] = c
        candles = sorted(seen.values(), key=lambda x: x["date"])

        closes = [c["close"] for c in candles]
        first_close = closes[0]
        last_close  = closes[-1]
        period_change     = round(last_close - first_close, 4)
        period_change_pct = round((period_change / first_close) * 100, 4) if first_close else None

        highs   = [c["high"]   for c in candles if c["high"]   is not None]
        lows    = [c["low"]    for c in candles if c["low"]    is not None]
        volumes = [c["volume"] for c in candles if c["volume"] is not None]

        result = {
            "symbol": symbol,
            "period": period,
            "data":   candles,
            "summary": {
                "first_close":      first_close,
                "last_close":       last_close,
                "period_high":      max(highs)   if highs   else None,
                "period_low":       min(lows)    if lows    else None,
                "period_change":    period_change,
                "period_change_pct": period_change_pct,
                "avg_volume":       int(np.mean(volumes)) if volumes else None,
            },
        }

        ttl = settings.cache_ttl_seconds if period == "1W" else settings.history_cache_ttl
        _cache_set(f"hist:{symbol}:{period}", result, ttl)
        return result

    except Exception as e:
        logger.error(f"get_historical_data({symbol}, {period}): {e}")
        raise RuntimeError(f"Could not fetch history for {symbol} ({period}): {e}")


# ── Company Info ──────────────────────────────────────────────────────
def get_stock_info(symbol: str) -> Dict:
    cached = _cache_get(f"info:{symbol}")
    if cached:
        return cached

    try:
        info = _ticker(symbol).info

        result = {
            "symbol":       symbol,
            "company_name": info.get("longName") or info.get("shortName") or symbol,
            "sector":       info.get("sector"),
            "industry":     info.get("industry"),
            "description":  (info.get("longBusinessSummary") or "")[:600] or None,
            "website":      info.get("website"),
            "employees":    info.get("fullTimeEmployees"),
            "market_cap":   info.get("marketCap"),
            "pe_ratio":     info.get("trailingPE"),
            "forward_pe":   info.get("forwardPE"),
            "eps":          info.get("trailingEps"),
            "dividend_yield": info.get("dividendYield"),
            "52_week_high": info.get("fiftyTwoWeekHigh"),
            "52_week_low":  info.get("fiftyTwoWeekLow"),
            "avg_volume":   info.get("averageVolume"),
            "beta":         info.get("beta"),
            "price_to_book": info.get("priceToBook"),
        }

        _cache_set(f"info:{symbol}", result, 3600)
        return result

    except Exception as e:
        logger.error(f"get_stock_info({symbol}): {e}")
        # Return partial info rather than raising
        return {"symbol": symbol, "company_name": symbol}


# ── Options ───────────────────────────────────────────────────────────

def get_option_expirations(symbol: str) -> List[str]:
    """List of available expiration dates for a symbol's options chain (YYYY-MM-DD)."""
    cached = _cache_get(f"opt-exp:{symbol}")
    if cached:
        return cached
    try:
        ticker = _ticker(symbol)
        expirations = list(ticker.options or [])
        _cache_set(f"opt-exp:{symbol}", expirations, 3600)
        return expirations
    except Exception as e:
        logger.error(f"get_option_expirations({symbol}): {e}")
        return []


def _serialize_chain_row(row, option_type: str) -> Dict:
    bid = _safe_float(row.get("bid"))
    ask = _safe_float(row.get("ask"))
    last = _safe_float(row.get("lastPrice"))
    # mid is the most reasonable "fair fill" — fall back to last if no bid/ask
    if bid is not None and ask is not None and bid > 0 and ask > 0:
        mid = round((bid + ask) / 2, 4)
    else:
        mid = last
    return {
        "contractSymbol": row.get("contractSymbol"),
        "type": option_type,
        "strike": _safe_float(row.get("strike")),
        "lastPrice": last,
        "bid": bid,
        "ask": ask,
        "mid": mid,
        "volume": _safe_int(row.get("volume")),
        "openInterest": _safe_int(row.get("openInterest")),
        "impliedVolatility": _safe_float(row.get("impliedVolatility")),
        "inTheMoney": bool(row.get("inTheMoney")) if row.get("inTheMoney") is not None else None,
    }


def get_option_chain(symbol: str, expiration: str) -> Dict:
    """Full option chain (calls + puts) for a single expiration date."""
    cached = _cache_get(f"opt-chain:{symbol}:{expiration}")
    if cached:
        return cached
    try:
        ticker = _ticker(symbol)
        chain = ticker.option_chain(expiration)  # NamedTuple(calls: DataFrame, puts: DataFrame)
        calls = [_serialize_chain_row(r, "call") for _, r in chain.calls.iterrows()]
        puts  = [_serialize_chain_row(r, "put")  for _, r in chain.puts.iterrows()]
        # Underlying price helps the UI compute moneyness and pick a default strike
        try:
            hist = ticker.history(period="1d", interval="1d", auto_adjust=True)
            underlying_price = _safe_float(hist["Close"].iloc[-1]) if not hist.empty else None
        except Exception:
            underlying_price = None
        result = {
            "symbol": symbol,
            "expiration": expiration,
            "underlyingPrice": underlying_price,
            "calls": calls,
            "puts": puts,
        }
        _cache_set(f"opt-chain:{symbol}:{expiration}", result, 300)
        return result
    except Exception as e:
        logger.error(f"get_option_chain({symbol}, {expiration}): {e}")
        raise RuntimeError(f"Could not fetch option chain for {symbol} {expiration}: {e}")


def get_option_quote(symbol: str, expiration: str, strike: float, option_type: str) -> Dict:
    """
    Single-contract quote. Returns the mid-price as `price` for use as the
    paper-trading fill price. option_type is 'call' or 'put'.
    """
    option_type = (option_type or "").lower()
    if option_type not in ("call", "put"):
        raise ValueError("option_type must be 'call' or 'put'")
    chain = get_option_chain(symbol, expiration)
    rows = chain["calls"] if option_type == "call" else chain["puts"]
    # Tolerant strike match — yfinance rounds slightly differently across calls
    target = round(float(strike), 4)
    match = next((r for r in rows if abs((r["strike"] or 0) - target) < 1e-3), None)
    if not match:
        raise RuntimeError(f"No {option_type} strike {strike} found for {symbol} {expiration}")
    return {
        "symbol": symbol,
        "expiration": expiration,
        "strike": match["strike"],
        "type": option_type,
        "price": match["mid"] if match["mid"] is not None else match["lastPrice"],
        "bid": match["bid"],
        "ask": match["ask"],
        "lastPrice": match["lastPrice"],
        "impliedVolatility": match["impliedVolatility"],
        "openInterest": match["openInterest"],
        "volume": match["volume"],
        "inTheMoney": match["inTheMoney"],
    }


# ── Search ────────────────────────────────────────────────────────────
def search_stocks(query: str, db_stocks: List[Dict]) -> List[Dict]:
    q = query.lower()
    return [
        s for s in db_stocks
        if q in s["symbol"].lower() or q in s["company_name"].lower()
    ][:10]
