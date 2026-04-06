# 🏏 CricVision – Real-Time Cricket Scoring & Analytics Platform

CricVision is a full-stack cricket scoring system designed with **production-grade architecture**.  
It provides real-time ball-by-ball scoring, match lifecycle management, and a foundation for advanced analytics.

This project focuses on **correct system design**, not just features.

---

## 🧠 Core Philosophy

- Backend is the **single source of truth**
- Frontend is a **pure UI layer (no business logic)**
- All match logic (scoring, innings flow, validation) lives in backend services
- Strict separation of concerns across layers

This ensures:
- No inconsistent match states
- Predictable scoring behavior
- Scalable and maintainable system

---

## 🚀 Tech Stack

| Layer       | Technology |
|------------|-----------|
| Frontend   | Next.js 14, TypeScript, Tailwind CSS |
| Backend    | FastAPI, SQLAlchemy |
| Database   | PostgreSQL |
| Realtime   | WebSockets |
| DevOps     | Docker (optional setup) |

---

## ⚡ Key Features

### 🏏 Match Scoring Engine
- Ball-by-ball scoring system
- Backend-controlled match state (innings, strike rotation, wickets)
- Undo functionality handled by backend
- No frontend calculations (prevents inconsistency)

### 🔄 Match Lifecycle Management
- Match creation → toss → innings → completion
- Backend-driven transitions (no UI assumptions)
- Support for innings break and result declaration

### 👥 Player & Team System
- Team creation and squad management
- Player tracking across matches
- Structured database relationships

### 📡 Real-Time Updates
- WebSocket-based live scoring updates
- UI syncs directly from backend state
- Designed for multi-device viewing

### 📊 Scoreboard & Timeline
- Live scoreboard (runs, wickets, overs)
- Ball timeline grouped by overs
- Backend-generated match progress

---

## 🏗️ Architecture Overview

Frontend (UI only)
   ↓
Controllers (API calls only)
   ↓
Backend API (FastAPI routes)
   ↓
Services Layer (ALL business logic)
   ↓
Database (PostgreSQL)

### Important Rules:
- ❌ No business logic in frontend
- ❌ No derived scoring logic in UI
- ✅ Backend computes everything
- ✅ UI reflects backend response only

---

## 📂 Project Structure (Simplified)

backend/
  api/                # Route handlers
  services/           # Business logic (scoring engine, match logic)
  database/           # Models & DB connection
  websocket/          # Real-time updates

frontend/
  app/                # Pages (Next.js)
  components/         # UI components
  controllers/        # API interaction layer
  hooks/              # State sync with backend

---

## ⚡ Local Setup

### 1. Clone the repository
git clone https://github.com/gabhishy-sketch/Cric_vision.git
cd Cric_vision

---

### 2. Backend Setup

cd backend

python -m venv venv
venv\Scripts\activate

pip install -r requirements.txt

uvicorn main:app --reload

Backend:
http://localhost:8000  
Docs:
http://localhost:8000/docs  

---

### 3. Frontend Setup

cd frontend

npm install
npm run dev

Frontend:
http://localhost:3000  

---

## 🔄 Match Flow

1. Create match  
2. Select teams and players  
3. Start match (toss handled in backend)  
4. Select striker, non-striker, bowler  
5. Record ball events  
6. Backend updates score + match state  
7. UI re-renders from backend response  

---

## 🧪 Current Status

- ✅ Core scoring engine implemented  
- ✅ Match lifecycle mostly stable  
- ⚠️ Some edge cases still being refined  
- ⚠️ UI is under active rebuild (Phase-based approach)  

---

## 🚧 Roadmap (Next Steps)

### Phase 1 — UI Stabilization
- Clean scoreboard UI
- Remove all frontend logic leakage
- Strict backend-driven rendering

### Phase 2 — Real-Time Sync
- Improve WebSocket reliability
- Multi-device live sync

### Phase 3 — Role-Based Access
- Scorer permissions
- Match ownership validation
- Secure endpoints

### Phase 4 — Advanced Features
- Tournament system
- Player stats aggregation
- Match history & analytics

### Phase 5 — AI Layer (Planned)
- Win probability model
- Player performance insights
- Smart recommendations

---

## 🎯 Goal

To build a **CricHeroes-level platform** with:
- Reliable scoring engine
- Strong backend architecture
- Real-time multi-user experience

---

## ⚠️ Note

This project prioritizes **correct architecture over quick features**.  
Some UI parts are intentionally simple while backend systems are being stabilized.

---

## 👨‍💻 Author

Built by Abhi  
Focused on building production-grade systems, not shortcuts.