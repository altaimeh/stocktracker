-- StockTracker Database Initialization

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    is_active BOOLEAN DEFAULT FALSE,
    activation_token VARCHAR(255),
    activation_token_expiry TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Stocks master table (50 stocks limit, expandable)
CREATE TABLE IF NOT EXISTS stocks (
    id SERIAL PRIMARY KEY,
    symbol VARCHAR(20) UNIQUE NOT NULL,
    company_name VARCHAR(255) NOT NULL,
    sector VARCHAR(100),
    industry VARCHAR(100),
    market_cap BIGINT,
    exchange VARCHAR(50) DEFAULT 'NASDAQ',
    currency VARCHAR(10) DEFAULT 'USD',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Watchlists (user-created lists)
CREATE TABLE IF NOT EXISTS watchlists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    color VARCHAR(7) DEFAULT '#22c55e',
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, name)
);

-- Watchlist groups
CREATE TABLE IF NOT EXISTS watchlist_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, name)
);

-- Link watchlists to groups
CREATE TABLE IF NOT EXISTS watchlist_group_members (
    group_id UUID NOT NULL REFERENCES watchlist_groups(id) ON DELETE CASCADE,
    watchlist_id UUID NOT NULL REFERENCES watchlists(id) ON DELETE CASCADE,
    PRIMARY KEY (group_id, watchlist_id)
);

-- Stocks in watchlists
CREATE TABLE IF NOT EXISTS watchlist_stocks (
    watchlist_id UUID NOT NULL REFERENCES watchlists(id) ON DELETE CASCADE,
    stock_id INTEGER NOT NULL REFERENCES stocks(id) ON DELETE CASCADE,
    added_at TIMESTAMP DEFAULT NOW(),
    sort_order INTEGER DEFAULT 0,
    notes TEXT,
    PRIMARY KEY (watchlist_id, stock_id)
);

-- Stock price data cache
CREATE TABLE IF NOT EXISTS stock_prices (
    id BIGSERIAL PRIMARY KEY,
    stock_id INTEGER NOT NULL REFERENCES stocks(id) ON DELETE CASCADE,
    price_date DATE NOT NULL,
    open_price DECIMAL(12,4),
    high_price DECIMAL(12,4),
    low_price DECIMAL(12,4),
    close_price DECIMAL(12,4) NOT NULL,
    adj_close DECIMAL(12,4),
    volume BIGINT,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(stock_id, price_date)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_stock_prices_stock_date ON stock_prices(stock_id, price_date DESC);
CREATE INDEX IF NOT EXISTS idx_watchlist_stocks_watchlist ON watchlist_stocks(watchlist_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_activation_token ON users(activation_token);

-- Insert 50 default stocks
INSERT INTO stocks (symbol, company_name, sector, industry, exchange) VALUES
('AAPL', 'Apple Inc.', 'Technology', 'Consumer Electronics', 'NASDAQ'),
('MSFT', 'Microsoft Corporation', 'Technology', 'Software', 'NASDAQ'),
('GOOGL', 'Alphabet Inc.', 'Technology', 'Internet Services', 'NASDAQ'),
('AMZN', 'Amazon.com Inc.', 'Consumer Cyclical', 'E-Commerce', 'NASDAQ'),
('NVDA', 'NVIDIA Corporation', 'Technology', 'Semiconductors', 'NASDAQ'),
('META', 'Meta Platforms Inc.', 'Technology', 'Social Media', 'NASDAQ'),
('TSLA', 'Tesla Inc.', 'Consumer Cyclical', 'Electric Vehicles', 'NASDAQ'),
('BRK.B', 'Berkshire Hathaway Inc.', 'Financial Services', 'Insurance', 'NYSE'),
('JPM', 'JPMorgan Chase & Co.', 'Financial Services', 'Banking', 'NYSE'),
('V', 'Visa Inc.', 'Financial Services', 'Payment Processing', 'NYSE'),
('UNH', 'UnitedHealth Group Inc.', 'Healthcare', 'Health Insurance', 'NYSE'),
('JNJ', 'Johnson & Johnson', 'Healthcare', 'Pharmaceuticals', 'NYSE'),
('XOM', 'Exxon Mobil Corporation', 'Energy', 'Oil & Gas', 'NYSE'),
('WMT', 'Walmart Inc.', 'Consumer Defensive', 'Retail', 'NYSE'),
('MA', 'Mastercard Incorporated', 'Financial Services', 'Payment Processing', 'NYSE'),
('PG', 'Procter & Gamble Co.', 'Consumer Defensive', 'Household Products', 'NYSE'),
('HD', 'The Home Depot Inc.', 'Consumer Cyclical', 'Home Improvement', 'NYSE'),
('CVX', 'Chevron Corporation', 'Energy', 'Oil & Gas', 'NYSE'),
('LLY', 'Eli Lilly and Company', 'Healthcare', 'Pharmaceuticals', 'NYSE'),
('MRK', 'Merck & Co. Inc.', 'Healthcare', 'Pharmaceuticals', 'NYSE'),
('ABBV', 'AbbVie Inc.', 'Healthcare', 'Pharmaceuticals', 'NYSE'),
('PEP', 'PepsiCo Inc.', 'Consumer Defensive', 'Beverages', 'NASDAQ'),
('KO', 'The Coca-Cola Company', 'Consumer Defensive', 'Beverages', 'NYSE'),
('BAC', 'Bank of America Corp.', 'Financial Services', 'Banking', 'NYSE'),
('AVGO', 'Broadcom Inc.', 'Technology', 'Semiconductors', 'NASDAQ'),
('COST', 'Costco Wholesale Corporation', 'Consumer Defensive', 'Retail', 'NASDAQ'),
('TMO', 'Thermo Fisher Scientific', 'Healthcare', 'Life Sciences', 'NYSE'),
('MCD', 'McDonald''s Corporation', 'Consumer Cyclical', 'Restaurants', 'NYSE'),
('CSCO', 'Cisco Systems Inc.', 'Technology', 'Networking', 'NASDAQ'),
('ACN', 'Accenture plc', 'Technology', 'IT Services', 'NYSE'),
('ABT', 'Abbott Laboratories', 'Healthcare', 'Medical Devices', 'NYSE'),
('CRM', 'Salesforce Inc.', 'Technology', 'CRM Software', 'NYSE'),
('DHR', 'Danaher Corporation', 'Healthcare', 'Life Sciences', 'NYSE'),
('NEE', 'NextEra Energy Inc.', 'Utilities', 'Renewable Energy', 'NYSE'),
('NKE', 'NIKE Inc.', 'Consumer Cyclical', 'Footwear', 'NYSE'),
('TXN', 'Texas Instruments Inc.', 'Technology', 'Semiconductors', 'NASDAQ'),
('QCOM', 'QUALCOMM Incorporated', 'Technology', 'Semiconductors', 'NASDAQ'),
('PM', 'Philip Morris International', 'Consumer Defensive', 'Tobacco', 'NYSE'),
('MS', 'Morgan Stanley', 'Financial Services', 'Investment Banking', 'NYSE'),
('UPS', 'United Parcel Service', 'Industrials', 'Courier Services', 'NYSE'),
('RTX', 'RTX Corporation', 'Industrials', 'Aerospace & Defense', 'NYSE'),
('AMGN', 'Amgen Inc.', 'Healthcare', 'Biotechnology', 'NASDAQ'),
('SPGI', 'S&P Global Inc.', 'Financial Services', 'Financial Data', 'NYSE'),
('BLK', 'BlackRock Inc.', 'Financial Services', 'Asset Management', 'NYSE'),
('INTU', 'Intuit Inc.', 'Technology', 'Financial Software', 'NASDAQ'),
('CAT', 'Caterpillar Inc.', 'Industrials', 'Construction Equipment', 'NYSE'),
('GILD', 'Gilead Sciences Inc.', 'Healthcare', 'Biotechnology', 'NASDAQ'),
('ADI', 'Analog Devices Inc.', 'Technology', 'Semiconductors', 'NASDAQ'),
('ISRG', 'Intuitive Surgical Inc.', 'Healthcare', 'Medical Devices', 'NASDAQ'),
('PLD', 'Prologis Inc.', 'Real Estate', 'Industrial REITs', 'NYSE')
ON CONFLICT (symbol) DO NOTHING;

-- ════════════════════════════════════════════════════════════════════
--  Paper Trading
-- ════════════════════════════════════════════════════════════════════

-- One account per user. Auto-created on registration. Holds cash balance.
CREATE TABLE IF NOT EXISTS accounts (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    cash_balance DECIMAL(18,4) NOT NULL DEFAULT 100000.0000,
    starting_balance DECIMAL(18,4) NOT NULL DEFAULT 100000.0000,
    realized_pnl DECIMAL(18,4) NOT NULL DEFAULT 0.0000,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Open stock positions, one row per (account, symbol).
CREATE TABLE IF NOT EXISTS stock_positions (
    id BIGSERIAL PRIMARY KEY,
    account_id UUID NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
    symbol VARCHAR(20) NOT NULL,
    quantity DECIMAL(18,6) NOT NULL,
    avg_cost DECIMAL(18,4) NOT NULL,
    opened_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE (account_id, symbol)
);

-- Open option positions. One row per unique (account, underlying, expiration, strike, type).
-- option_type: 'CALL' or 'PUT'. contracts is integer; 1 contract = 100 shares.
CREATE TABLE IF NOT EXISTS option_positions (
    id BIGSERIAL PRIMARY KEY,
    account_id UUID NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
    underlying VARCHAR(20) NOT NULL,
    expiration DATE NOT NULL,
    strike DECIMAL(18,4) NOT NULL,
    option_type VARCHAR(4) NOT NULL CHECK (option_type IN ('CALL','PUT')),
    contracts INTEGER NOT NULL,
    avg_premium DECIMAL(18,4) NOT NULL,
    opened_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE (account_id, underlying, expiration, strike, option_type)
);

-- Every executed order (buy or sell, stock or option). Audit trail / trade journal.
CREATE TABLE IF NOT EXISTS orders (
    id BIGSERIAL PRIMARY KEY,
    account_id UUID NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
    instrument_type VARCHAR(8) NOT NULL CHECK (instrument_type IN ('STOCK','OPTION')),
    symbol VARCHAR(20) NOT NULL,           -- ticker for stock, underlying for option
    side VARCHAR(4) NOT NULL CHECK (side IN ('BUY','SELL')),
    quantity DECIMAL(18,6) NOT NULL,        -- shares for stock, contracts for option
    price DECIMAL(18,4) NOT NULL,           -- per-share or per-contract premium
    total DECIMAL(18,4) NOT NULL,           -- signed cash impact: +cash on sell, -cash on buy
    realized_pnl DECIMAL(18,4),             -- only set on closing trades
    -- Option-only fields, NULL for stocks:
    expiration DATE,
    strike DECIMAL(18,4),
    option_type VARCHAR(4) CHECK (option_type IN ('CALL','PUT')),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_account_created ON orders(account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stock_positions_account ON stock_positions(account_id);
CREATE INDEX IF NOT EXISTS idx_option_positions_account ON option_positions(account_id);

-- Daily portfolio value snapshots; powers the equity curve chart.
CREATE TABLE IF NOT EXISTS portfolio_snapshots (
    id BIGSERIAL PRIMARY KEY,
    account_id UUID NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
    snapshot_date DATE NOT NULL,
    cash DECIMAL(18,4) NOT NULL,
    stock_value DECIMAL(18,4) NOT NULL DEFAULT 0,
    option_value DECIMAL(18,4) NOT NULL DEFAULT 0,
    total_value DECIMAL(18,4) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE (account_id, snapshot_date)
);

CREATE INDEX IF NOT EXISTS idx_snapshots_account_date ON portfolio_snapshots(account_id, snapshot_date);

-- Auto-create an account row whenever a new user is inserted.
-- Lets registration "just work" without app-side coordination.
CREATE OR REPLACE FUNCTION create_account_for_new_user() RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO accounts (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_create_account_for_new_user ON users;
CREATE TRIGGER trg_create_account_for_new_user
AFTER INSERT ON users
FOR EACH ROW EXECUTE FUNCTION create_account_for_new_user();

-- Backfill: any existing user without an account gets one now.
INSERT INTO accounts (user_id)
SELECT id FROM users WHERE id NOT IN (SELECT user_id FROM accounts);

