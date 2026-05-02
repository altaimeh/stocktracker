# StockTracker Pro — Full Developer Guide

## Table of Contents
1. [Project Overview](#overview)
2. [Architecture](#architecture)
3. [Quick Start (Docker)](#quick-start)
4. [Manual Setup](#manual-setup)
5. [Configuration Reference](#configuration)
6. [API Reference](#api-reference)
7. [Features Deep-Dive](#features)
8. [Adding More Stocks](#adding-stocks)
9. [Email Setup](#email-setup)
10. [Deployment](#deployment)
11. [Troubleshooting](#troubleshooting)

---

## Overview

StockTracker Pro is a full-stack stock market application:

| Layer          | Technology                          | Port |
|----------------|-------------------------------------|------|
| Frontend       | React 18, lightweight-charts        | 3000 |
| User/Auth API  | Java 17, Spring Boot 3.2            | 8080 |
| Market Data    | Python 3.11, FastAPI, yfinance      | 8000 |
| Database       | PostgreSQL 15                       | 5432 |
| Cache          | Redis 7                             | 6379 |

---

## Architecture

```
Browser (React)
    │
    ├─── /api/auth/**          ──► Java Spring Boot (Port 8080)
    ├─── /api/watchlists/**    ──► Java Spring Boot   │
    ├─── /api/groups/**        ──► Java Spring Boot   │
    ├─── /api/stocks/**        ──► Java Spring Boot   ▼
    │                              PostgreSQL (users, watchlists, stocks)
    │
    ├─── /api/prices/**        ──► Python FastAPI (Port 8000)
    ├─── /api/history/**       ──► Python FastAPI   │
    ├─── /api/info/**          ──► Python FastAPI   ├── yfinance → Yahoo Finance
    └─── /api/market-status    ──► Python FastAPI   └── Redis cache
```

**Why two backends?**
- Java handles all stateful operations: user accounts, auth (JWT), watchlists, groups
- Python handles all market data: live prices, historical OHLCV, company info via yfinance
- Clean separation means either can be scaled independently

---

## Quick Start (Docker)

### Prerequisites
- Docker Desktop or Docker Engine + docker-compose
- Git

### Steps

```bash
# 1. Clone / download project
cd stocktracker

# 2. Configure environment
cp .env.example .env
# Edit .env with your SMTP credentials (see Email Setup section)

# 3. Start everything
./setup.sh up

# OR on Windows:
docker-compose up --build -d
```

Visit **http://localhost:3000**

---

## Manual Setup (No Docker)

### 1. PostgreSQL

```bash
psql -U postgres
CREATE DATABASE stocktracker;
CREATE USER stockuser WITH PASSWORD 'stockpass123';
GRANT ALL PRIVILEGES ON DATABASE stocktracker TO stockuser;
\q

# Run schema
psql -U stockuser -d stocktracker -f init.sql
```

### 2. Redis

```bash
# macOS
brew install redis && brew services start redis

# Ubuntu/Debian
sudo apt install redis-server && sudo systemctl start redis

# Verify
redis-cli ping  # → PONG
```

### 3. Python FastAPI

```bash
cd backend-python
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt

# Configure
cp .env.example .env            # Edit if needed

# Start
uvicorn app.main:app --reload --port 8000
# API docs: http://localhost:8000/docs
```

### 4. Java Spring Boot

```bash
cd backend-java

# Configure (edit src/main/resources/application-local.yml)
# Add your SMTP credentials

# Start
mvn spring-boot:run -Dspring-boot.run.profiles=local

# OR build jar first
mvn clean package -DskipTests
java -jar target/stocktracker-api-1.0.0.jar --spring.profiles.active=local
```

### 5. React Frontend

```bash
cd frontend
npm install

# Configure
# Edit .env.local — already set to localhost by default

npm start
# Opens http://localhost:3000
```

---

## Configuration

### Critical Settings (`.env`)

| Variable | Description | Default |
|----------|-------------|---------|
| `JWT_SECRET` | JWT signing key — **CHANGE IN PRODUCTION** | (weak default) |
| `MAIL_USERNAME` | SMTP email address | — |
| `MAIL_PASSWORD` | SMTP app password | — |
| `POSTGRES_PASSWORD` | DB password | stockpass123 |
| `FRONTEND_URL` | URL for email links | http://localhost:3000 |

### Python Cache TTLs (`backend-python/app/config.py`)

| Setting | Default | Description |
|---------|---------|-------------|
| `cache_ttl_seconds` | 300 (5 min) | Live price cache duration |
| `history_cache_ttl` | 3600 (1 hr) | Historical data cache |

### Stock price refresh

Stock rows in the frontend refresh every **30 seconds** automatically.
Change this in `frontend/src/components/stocks/StockRow.js`:
```js
const interval = setInterval(fetchPrice, 30000); // ← change ms value
```

---

## API Reference

### Java API (Port 8080)

#### Auth Endpoints (Public)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login, returns JWT |
| GET | `/api/auth/activate?token=` | Activate account |
| POST | `/api/auth/resend-activation?email=` | Resend activation email |

#### Stock Endpoints (Public)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/stocks/public/all` | List all 50 stocks |
| GET | `/api/stocks/public/search?q=` | Search stocks |
| GET | `/api/stocks/public/count` | Count / limit info |

#### Watchlist Endpoints (Auth Required)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/watchlists` | Get user's watchlists |
| POST | `/api/watchlists` | Create watchlist |
| PUT | `/api/watchlists/{id}` | Update watchlist |
| DELETE | `/api/watchlists/{id}` | Delete watchlist |
| POST | `/api/watchlists/{id}/stocks` | Add stock |
| DELETE | `/api/watchlists/{id}/stocks/{stockId}` | Remove stock |

#### Group Endpoints (Auth Required)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/groups` | Get user's groups |
| POST | `/api/groups` | Create group |
| POST | `/api/groups/{gId}/watchlists/{wId}` | Add watchlist to group |
| DELETE | `/api/groups/{id}` | Delete group |

### Python API (Port 8000)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/prices/{symbol}` | Current price + change |
| POST | `/api/prices/batch` | Batch prices (JSON array of symbols) |
| GET | `/api/history/{symbol}?period=` | OHLCV history (1W/1M/3M/YTD/1Y/5Y) |
| GET | `/api/info/{symbol}` | Company fundamentals |
| GET | `/api/stocks` | All stocks from DB |
| GET | `/api/search?q=` | Search stocks |
| GET | `/api/market-status` | US market open/closed status |

Interactive docs: **http://localhost:8000/docs**

---

## Features Deep-Dive

### Theme System (Market Hours)

The app automatically switches between **light mode** (market open) and **dark mode** (after hours):

- Checks market status on load and every 60 seconds
- US Eastern Time: Mon–Fri 9:30 AM – 4:00 PM = Light theme
- All other times = Dark theme (default)
- Smooth 0.6s CSS transition between themes
- All colors via CSS custom properties (`--bg`, `--accent`, etc.)

To override the theme for testing, run in browser console:
```js
document.documentElement.setAttribute('data-theme', 'light')   // force light
document.documentElement.setAttribute('data-theme', 'dark')    // force dark
```

### Charts

Two modes available for any stock:

**Line Chart** (default)
- Green line with gradient fill
- Interactive crosshair showing exact price
- Pan and zoom with mouse/touch

**Candlestick Chart**
- Green candles = price closed higher than open
- Red candles = price closed lower than open
- OHLC values shown on hover
- Full pan/zoom support

Both charts use [lightweight-charts](https://github.com/tradingview/lightweight-charts) v4.

### Authentication Flow

```
Register → Email sent → Click activation link → Account active → Login → JWT token
```

- JWT expiry: 24 hours (configurable in `application.yml`)
- Activation token expiry: 24 hours
- Passwords: BCrypt-hashed (strength 10)
- All protected endpoints require `Authorization: Bearer <token>` header

### Watchlists & Groups

- **Watchlists**: Named lists of stocks, with a custom color label
- **Groups**: Collections of watchlists for organisation
- Each user has their own independent watchlists/groups
- No limit on number of watchlists per user (only stock count per DB is 50)

---

## Adding More Stocks

The database supports 50 stocks by default. To add more:

### Via Admin API
```bash
curl -X POST http://localhost:8080/api/stocks/admin/add \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT" \
  -d '{
    "symbol": "PLTR",
    "companyName": "Palantir Technologies Inc.",
    "sector": "Technology",
    "industry": "Software",
    "exchange": "NYSE"
  }'
```

### Via SQL
```sql
-- First remove an inactive stock or increase limit
INSERT INTO stocks (symbol, company_name, sector, industry, exchange)
VALUES ('PLTR', 'Palantir Technologies Inc.', 'Technology', 'Software', 'NYSE');
```

### Increase the 50-stock limit
Edit `StockController.java`:
```java
if (count >= 50) {  // ← change 50 to your new limit
```

---

## Email Setup

### Gmail (Recommended)

1. Enable 2-Factor Authentication on your Google account
2. Go to: https://myaccount.google.com/apppasswords
3. Create an App Password for "Mail"
4. Copy the 16-character password

```env
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=your-email@gmail.com
MAIL_PASSWORD=abcd efgh ijkl mnop   # the 16-char app password
```

### Other Providers

| Provider | Host | Port |
|----------|------|------|
| Outlook/Hotmail | smtp-mail.outlook.com | 587 |
| Yahoo Mail | smtp.mail.yahoo.com | 587 |
| SendGrid | smtp.sendgrid.net | 587 |
| Mailgun | smtp.mailgun.org | 587 |

### Testing Without Email

For development, you can auto-activate accounts by setting `is_active = true` in the DB:
```sql
UPDATE users SET is_active = true WHERE email = 'test@example.com';
```

---

## Deployment

### Production Checklist

- [ ] Change `JWT_SECRET` to a random 64+ character string
- [ ] Change all default passwords in `.env`
- [ ] Set `FRONTEND_URL` to your actual domain
- [ ] Configure real SMTP credentials
- [ ] Use HTTPS (add an nginx reverse proxy with SSL)
- [ ] Set `REACT_APP_JAVA_API_URL` and `REACT_APP_PYTHON_API_URL` to production URLs

### Generate a Strong JWT Secret
```bash
openssl rand -base64 64
# or
python3 -c "import secrets; print(secrets.token_hex(64))"
```

### Nginx Reverse Proxy (Production)

```nginx
server {
    listen 443 ssl;
    server_name yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
    }
    location /api/ {
        proxy_pass http://localhost:8080;
        proxy_set_header Authorization $http_authorization;
    }
    location /market/ {
        proxy_pass http://localhost:8000;
    }
}
```

---

## Troubleshooting

### "Cannot connect to database"
```bash
docker-compose logs postgres
# Check postgres is healthy
docker-compose ps
```

### "yfinance rate limited"
Yahoo Finance occasionally rate-limits requests. The Python service has Redis caching to mitigate this. If you see 429 errors, wait a few minutes.

### "Email not sending"
```bash
docker-compose logs backend-java | grep -i mail
# Common issues:
# - Gmail: needs App Password, not account password
# - Wrong MAIL_PORT (use 587 for TLS, not 465)
```

### Java won't start: "Table not found"
The schema from `init.sql` needs to run first:
```bash
docker-compose up postgres -d
sleep 5
docker-compose up backend-java -d
```

### Frontend shows "Network Error"
Check CORS — the Java and Python backends allow all origins by default.
Verify `REACT_APP_JAVA_API_URL` and `REACT_APP_PYTHON_API_URL` point to running services.

### Rebuild a single service
```bash
./setup.sh rebuild backend-python
# or
docker-compose up --build -d backend-java
```
