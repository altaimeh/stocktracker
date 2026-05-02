#!/bin/bash
# ─────────────────────────────────────────────────────────────
#  StockTracker Pro — Setup & Start Script
# ─────────────────────────────────────────────────────────────
set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

print() { echo -e "${GREEN}[StockTracker]${NC} $1"; }
warn()  { echo -e "${YELLOW}[WARNING]${NC} $1"; }
error() { echo -e "${RED}[ERROR]${NC} $1"; exit 1; }
info()  { echo -e "${BLUE}[INFO]${NC} $1"; }

echo ""
echo -e "${GREEN}╔════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║     StockTracker Pro — Setup           ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════╝${NC}"
echo ""

# ── Check prerequisites ──────────────────────
print "Checking prerequisites..."

check_cmd() {
  if ! command -v $1 &>/dev/null; then
    error "$1 is required but not installed. Please install it first."
  fi
  info "  ✓ $1 found: $(command -v $1)"
}

check_cmd docker
check_cmd docker-compose || check_cmd "docker compose"

# ── Check .env ───────────────────────────────
if [ ! -f ".env" ]; then
  warn ".env not found — copying from .env.example"
  cp .env.example .env
  echo ""
  warn "IMPORTANT: Edit .env with your SMTP credentials before running!"
  warn "  MAIL_USERNAME=your-email@gmail.com"
  warn "  MAIL_PASSWORD=your-app-password"
  echo ""
  read -p "Continue with default settings? (y/N): " confirm
  [[ "$confirm" =~ ^[Yy]$ ]] || { print "Exiting. Edit .env and re-run."; exit 0; }
fi

# ── Parse command ─────────────────────────────
COMMAND=${1:-"up"}

case "$COMMAND" in
  up|start)
    print "Starting all services..."
    docker-compose up --build -d
    echo ""
    print "Waiting for services to be healthy..."
    sleep 5

    # Wait for postgres
    print "Waiting for PostgreSQL..."
    for i in {1..30}; do
      if docker-compose exec -T postgres pg_isready -U stockuser -d stocktracker &>/dev/null; then
        info "  ✓ PostgreSQL ready"
        break
      fi
      sleep 2
    done

    # Wait for Java API
    print "Waiting for Java API..."
    for i in {1..40}; do
      if curl -sf http://localhost:8080/actuator/health &>/dev/null; then
        info "  ✓ Java API ready"
        break
      fi
      sleep 3
    done

    # Wait for Python API
    print "Waiting for Python API..."
    for i in {1..30}; do
      if curl -sf http://localhost:8000/health &>/dev/null; then
        info "  ✓ Python API ready"
        break
      fi
      sleep 2
    done

    echo ""
    echo -e "${GREEN}╔════════════════════════════════════════════╗${NC}"
    echo -e "${GREEN}║  🚀 StockTracker Pro is running!           ║${NC}"
    echo -e "${GREEN}╠════════════════════════════════════════════╣${NC}"
    echo -e "${GREEN}║  Frontend:    http://localhost:3000        ║${NC}"
    echo -e "${GREEN}║  Java API:    http://localhost:8080        ║${NC}"
    echo -e "${GREEN}║  Python API:  http://localhost:8000        ║${NC}"
    echo -e "${GREEN}║  PostgreSQL:  localhost:5432               ║${NC}"
    echo -e "${GREEN}║  Redis:       localhost:6379               ║${NC}"
    echo -e "${GREEN}╚════════════════════════════════════════════╝${NC}"
    echo ""
    print "View logs: ./setup.sh logs"
    print "Stop:      ./setup.sh down"
    ;;

  down|stop)
    print "Stopping all services..."
    docker-compose down
    print "All services stopped."
    ;;

  restart)
    print "Restarting services..."
    docker-compose restart
    ;;

  logs)
    SERVICE=${2:-""}
    if [ -n "$SERVICE" ]; then
      docker-compose logs -f "$SERVICE"
    else
      docker-compose logs -f
    fi
    ;;

  clean)
    warn "This will remove ALL containers, volumes, and data!"
    read -p "Are you sure? (y/N): " confirm
    [[ "$confirm" =~ ^[Yy]$ ]] || exit 0
    docker-compose down -v --remove-orphans
    print "Cleaned up all resources."
    ;;

  status)
    docker-compose ps
    ;;

  rebuild)
    SERVICE=${2:-""}
    print "Rebuilding ${SERVICE:-all services}..."
    docker-compose up --build -d $SERVICE
    ;;

  dev)
    # Start only infrastructure, run services locally
    print "Starting infrastructure only (DB + Redis)..."
    docker-compose up -d postgres redis
    echo ""
    info "Infrastructure ready. Now start services manually:"
    info "  Java:    cd backend-java && mvn spring-boot:run"
    info "  Python:  cd backend-python && uvicorn app.main:app --reload --port 8000"
    info "  React:   cd frontend && npm install && npm start"
    ;;

  *)
    echo "Usage: $0 [command] [options]"
    echo ""
    echo "Commands:"
    echo "  up/start      Build and start all services (default)"
    echo "  down/stop     Stop all services"
    echo "  restart       Restart all services"
    echo "  logs [svc]    Follow logs (optional: service name)"
    echo "  status        Show service status"
    echo "  rebuild [svc] Rebuild and restart (optional: service name)"
    echo "  clean         Remove all containers and volumes"
    echo "  dev           Start only DB + Redis (for local dev)"
    echo ""
    echo "Service names: postgres, redis, backend-python, backend-java, frontend"
    ;;
esac
