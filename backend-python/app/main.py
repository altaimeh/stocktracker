from fastapi import FastAPI, HTTPException, Query, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from typing import List
import logging
import pytz
from datetime import datetime

from app.database import get_db
from app.services.stock_service import (
    get_current_price, get_batch_prices, get_historical_data,
    get_stock_info, search_stocks,
    get_option_expirations, get_option_chain, get_option_quote
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="StockTracker Python API",
    description="Market data service — yfinance powered",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Global exception handler so errors always return JSON ─────────────
@app.exception_handler(RuntimeError)
async def runtime_error_handler(request, exc):
    return JSONResponse(
        status_code=503,
        content={"detail": str(exc), "type": "market_data_error"}
    )

@app.exception_handler(Exception)
async def generic_error_handler(request, exc):
    logger.error(f"Unhandled error: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error", "type": "server_error"}
    )


# ── Health ────────────────────────────────────────────────────────────
@app.get("/health")
def health():
    return {"status": "healthy", "service": "python-market-data", "timestamp": datetime.utcnow().isoformat()}


# ── Market Status ─────────────────────────────────────────────────────
@app.get("/api/market-status")
def market_status():
    eastern = pytz.timezone("US/Eastern")
    now = datetime.now(eastern)
    is_weekday = now.weekday() < 5
    open_t  = now.replace(hour=9,  minute=30, second=0, microsecond=0)
    close_t = now.replace(hour=16, minute=0,  second=0, microsecond=0)
    is_open = is_weekday and open_t <= now <= close_t
    return {
        "is_open": is_open,
        "current_time_et": now.strftime("%Y-%m-%d %H:%M:%S %Z"),
        "market_open": "09:30 ET",
        "market_close": "16:00 ET",
        "day_of_week": now.strftime("%A"),
    }


# ── Prices ────────────────────────────────────────────────────────────
@app.get("/api/prices/{symbol}")
def price(symbol: str):
    symbol = symbol.upper().strip()
    try:
        return get_current_price(symbol)
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.error(f"price({symbol}): {e}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch price for {symbol}")


@app.post("/api/prices/batch")
def batch_prices(symbols: List[str]):
    symbols = [s.upper().strip() for s in symbols if s.strip()]
    if not symbols:
        return []
    return get_batch_prices(symbols)


# ── Historical data ───────────────────────────────────────────────────
@app.get("/api/history/{symbol}")
def history(
    symbol: str,
    period: str = Query("1M", pattern="^(1W|1M|3M|YTD|1Y|5Y)$")
):
    symbol = symbol.upper().strip()
    try:
        return get_historical_data(symbol, period)
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.error(f"history({symbol}, {period}): {e}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch history for {symbol}")


# ── Company info ──────────────────────────────────────────────────────
@app.get("/api/info/{symbol}")
def stock_info(symbol: str):
    symbol = symbol.upper().strip()
    return get_stock_info(symbol)  # never raises, returns partial on failure


# ── Stocks list (from DB) ─────────────────────────────────────────────
@app.get("/api/stocks")
def list_stocks(db: Session = Depends(get_db)):
    from sqlalchemy import text
    rows = db.execute(
        text("SELECT id, symbol, company_name, sector, industry, exchange FROM stocks WHERE is_active = true ORDER BY symbol")
    ).fetchall()
    return [
        {"id": r[0], "symbol": r[1], "company_name": r[2],
         "sector": r[3], "industry": r[4], "exchange": r[5]}
        for r in rows
    ]


# ── Options ───────────────────────────────────────────────────────────
@app.get("/api/options/{symbol}/expirations")
def option_expirations(symbol: str):
    symbol = symbol.upper().strip()
    return {"symbol": symbol, "expirations": get_option_expirations(symbol)}


@app.get("/api/options/{symbol}/chain")
def option_chain(symbol: str, expiration: str = Query(..., pattern=r"^\d{4}-\d{2}-\d{2}$")):
    symbol = symbol.upper().strip()
    try:
        return get_option_chain(symbol, expiration)
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.error(f"option_chain({symbol}, {expiration}): {e}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch option chain: {e}")


@app.get("/api/options/{symbol}/quote")
def option_quote(
    symbol: str,
    expiration: str = Query(..., pattern=r"^\d{4}-\d{2}-\d{2}$"),
    strike: float = Query(..., gt=0),
    type: str = Query(..., pattern="^(call|put)$"),
):
    symbol = symbol.upper().strip()
    try:
        return get_option_quote(symbol, expiration, strike, type)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"option_quote({symbol}): {e}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch option quote: {e}")


# ── Search ────────────────────────────────────────────────────────────
@app.get("/api/search")
def search(q: str = Query(..., min_length=1), db: Session = Depends(get_db)):
    from sqlalchemy import text
    rows = db.execute(
        text("SELECT symbol, company_name, sector, exchange FROM stocks WHERE is_active = true ORDER BY symbol")
    ).fetchall()
    db_stocks = [{"symbol": r[0], "company_name": r[1], "sector": r[2], "exchange": r[3]} for r in rows]
    return search_stocks(q, db_stocks)
