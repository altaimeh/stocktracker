# 📈 StockTracker Pro

A full-stack stock market tracking application built with Java Spring Boot, Python FastAPI, and React.

## Architecture

```
┌─────────────────┐    ┌──────────────────────┐    ┌──────────────────┐
│   React Frontend │───▶│  Java Spring Boot API │───▶│  PostgreSQL DB   │
│   (Port 3000)    │    │  (Port 8080)          │    │  (Port 5432)     │
└─────────────────┘    └──────────┬───────────┘    └──────────────────┘
                                   │
                                   ▼
                        ┌──────────────────────┐    ┌──────────────────┐
                        │  Python FastAPI       │───▶│  Redis Cache     │
                        │  (Port 8000)          │    │  (Port 6379)     │
                        └──────────────────────┘    └──────────────────┘
```

## Features

- 🔐 JWT Authentication with email verification
- 📊 Real-time stock tracking (50 pre-loaded stocks)
- 📋 Custom watchlists and stock groups
- 🕯️ Candlestick & Line charts
- 🌗 Auto dark/light mode based on market hours
- 📅 Historical data: 1W, 1M, 3M, YTD, 1Y, 5Y
- 🔍 Stock search
- 📧 Email activation

## Quick Start

```bash
docker-compose up --build
```

Visit: http://localhost:3000

## Manual Setup

### Prerequisites
- Java 17+, Maven
- Python 3.11+
- Node.js 18+
- PostgreSQL 15+
- Redis 7+

### Backend (Java)
```bash
cd backend-java
mvn spring-boot:run
```

### Backend (Python)
```bash
cd backend-python
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install && npm start
```

## Default Stocks (50)
AAPL, MSFT, GOOGL, AMZN, NVDA, META, TSLA, BRK.B, JPM, V,
UNH, JNJ, XOM, WMT, MA, PG, HD, CVX, LLY, MRK,
ABBV, PEP, KO, BAC, AVGO, COST, TMO, MCD, CSCO, ACN,
ABT, CRM, DHR, NEE, NKE, TXN, QCOM, PM, MS, UPS,
RTX, AMGN, SPGI, BLK, INTU, CAT, GILD, ADI, ISRG, PLD
