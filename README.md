# 🏏 CricVision – AI Powered Cricket Analytics & Scoring Platform

A production-ready full-stack cricket platform with real-time ball-by-ball scoring, AI analytics, tournament management, and win probability prediction.

## 🚀 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14 + Tailwind CSS + Framer Motion + Recharts |
| Backend | Python FastAPI + SQLAlchemy + WebSockets |
| Database | PostgreSQL 16 + Redis 7 |
| AI/ML | scikit-learn, numpy, pandas |
| Deployment | Docker Compose |

---

## ⚡ Quick Start (Docker — Recommended)

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

### 1. Clone and configure
```bash
git clone https://github.com/your-org/cricvision.git
cd cricvision
cp .env.example .env
```

### 2. Start all services
```bash
docker-compose up -d
```

Services start on:
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/docs
- PostgreSQL: localhost:5432
- Redis: localhost:6379

### 3. Seed sample data
```bash
docker exec cricvision_backend python database/seed.py
```

### 4. Login with demo account
- **Admin**: `admin` / `Admin@123`
- **Player**: any seeded username / `Player@123`

---

## 🛠️ Manual Setup (Development)

### Backend

```bash
cd backend

# Create virtual environment
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # Mac/Linux

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp ../.env.example .env
# Edit .env with your PostgreSQL and Redis connection strings

# Start PostgreSQL and Redis (or use Docker just for those)
docker run -d --name pg -e POSTGRES_DB=cricvision_db -e POSTGRES_USER=cricvision -e POSTGRES_PASSWORD=cricvision_pass -p 5432:5432 postgres:16-alpine
docker run -d --name redis -p 6379:6379 redis:7-alpine

# Run the backend (auto-creates tables on startup)
uvicorn main:app --reload --host 0.0.0.0 --port 8000

# Seed sample data (in a second terminal)
python database/seed.py
```

API docs available at: http://localhost:8000/docs

### Frontend

```bash
cd frontend

# Install dependencies
npm install

# Configure environment
# .env.local is already pre-configured for local development

# Start dev server
npm run dev
```

Frontend available at: http://localhost:3000

---

## 🏗️ Project Structure

```
cricvision/
├── backend/
│   ├── main.py                  # FastAPI app entry point
│   ├── api/
│   │   ├── auth.py              # JWT signup/login/me
│   │   ├── players.py           # Player profile & stats
│   │   ├── teams.py             # Team management
│   │   ├── matches.py           # Match creation & ball recording
│   │   ├── tournaments.py       # Tournament/fixtures/points
│   │   ├── analytics.py         # AI analytics endpoints
│   │   └── admin.py             # Admin dashboard API
│   ├── database/
│   │   ├── models.py            # SQLAlchemy ORM models
│   │   ├── connection.py        # DB + Redis connection
│   │   └── seed.py              # Sample data seeder
│   ├── services/
│   │   ├── scoring_engine.py    # Ball stats, scorecard, highlights
│   │   └── tournament_service.py # Points table, NRR, fixtures
│   ├── ai_models/
│   │   ├── win_probability.py   # Live win probability model
│   │   └── player_classifier.py # Classification, ranking, suggestions
│   ├── auth/
│   │   ├── security.py          # JWT utils, bcrypt hashing
│   │   └── dependencies.py      # FastAPI auth dependencies
│   ├── websocket/
│   │   ├── manager.py           # WebSocket connection manager
│   │   └── scoring.py           # WebSocket endpoint
│   └── requirements.txt
│
├── frontend/
│   ├── app/
│   │   ├── page.tsx             # Landing page
│   │   ├── (auth)/login/        # Login page
│   │   ├── (auth)/signup/       # Signup with role selector
│   │   ├── dashboard/           # User dashboard
│   │   ├── matches/             # Match list
│   │   ├── matches/[id]/        # Match detail + live scorecard
│   │   ├── matches/[id]/score/  # Ball-by-ball scoring interface
│   │   ├── matches/new/         # Match creation form
│   │   ├── players/             # Player rankings list
│   │   ├── players/[id]/        # Player profile + career charts
│   │   ├── teams/               # Teams
│   │   ├── tournaments/         # Tournament list
│   │   ├── tournaments/[id]/    # Points table, fixtures, leaderboards
│   │   ├── analytics/           # Analytics dashboard
│   │   ├── ai-insights/         # AI win probability & predictions
│   │   └── admin/               # Admin dashboard
│   ├── components/ui/           # Navigation, shared UI
│   ├── hooks/                   # useAuth, useWebSocket
│   ├── services/api.ts          # Axios API client
│   └── package.json
│
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## 🤖 AI Features

### Win Probability Model
- Logistic sigmoid based on: current score, RRR, CRR, wickets remaining, balls remaining
- Updates in real-time via WebSocket every ball

### Player Classification
- Rule-based AI classifies players: Power Hitter, Anchor, Finisher, Death Bowler, etc.
- Based on batting strike rate, bowling economy, and role

### Smart Ranking Score
- Composite 0-1000 score: `batting_score + bowling_score`
- Weighted: avg, strike rate, wickets per match, economy

### Improvement Suggestions
- Personalized based on dot-ball %, boundary %, economy, and strike rate patterns

### Captain Assistant
- Recommends bowler matchups vs specific batsman type
- Suggests batting order and fielding placements

---

## 📡 API Reference

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/signup` | Register user + create player |
| POST | `/api/auth/login` | Login → JWT token |
| GET | `/api/auth/me` | Get current user |

### Matches
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/matches/` | Create match |
| POST | `/api/matches/{id}/toss` | Set toss + start match |
| POST | `/api/matches/{id}/balls` | Record ball event |
| GET | `/api/matches/{id}/scorecard` | Full scorecard |
| GET | `/api/matches/{id}/highlights` | AI-detected highlights |

### Analytics (AI)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/analytics/player/{id}` | Player AI analytics + suggestions |
| GET | `/api/analytics/match/{id}/win_probability` | Live win probability |
| GET | `/api/analytics/match/{id}/phase` | Powerplay/middle/death analysis |
| GET | `/api/analytics/match/{id}/captain_assistant` | Captain suggestions |

### WebSocket
```
ws://localhost:8000/ws/match/{match_id}
```
Receives JSON events: `{ type: "ball_update", scorecard: {...}, last_ball: {...} }`

---

## ☁️ Cloud Deployment

### Frontend → Vercel
```bash
cd frontend
npm run build
vercel deploy --prod
```
Set environment variables in Vercel dashboard.

### Backend → Render / Railway
1. Push `backend/` folder to separate GitHub repo or subdirectory
2. Deploy as Web Service with build command: `pip install -r requirements.txt`
3. Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
4. Add environment variables (DATABASE_URL, REDIS_URL, SECRET_KEY)

### Database → Supabase / Neon / Railway PostgreSQL
- Create a PostgreSQL database
- Update `DATABASE_URL` and `ASYNC_DATABASE_URL`
- The app auto-creates tables on first startup

---

## 📊 Database Schema (Key Tables)

```sql
users           -- Authentication, roles (player/admin/scorer)
players         -- Career stats, classification, rank score
teams           -- Team roster, captain, vice-captain
team_players    -- Many-to-many: teams <-> players
matches         -- Match metadata, status, result
ball_events     -- Every delivery: runs, extras, wickets
tournaments     -- League/knockout tournament config
tournament_teams -- Points table: W/L/NRR per team
```

---

## 🧪 Testing

```bash
# Backend
cd backend
pip install pytest pytest-asyncio httpx
pytest tests/ -v

# Frontend build check
cd frontend
npm run build
```

---

## 🎯 Demo Credentials

| Role | Username | Password |
|------|----------|----------|
| Admin | `admin` | `Admin@123` |
| Player | Any seeded player name | `Player@123` |

> Seeded data includes: **60 players**, **5 teams**, **1 tournament**, **10 matches** with full ball-by-ball events
