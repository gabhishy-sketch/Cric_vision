import os
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager

from database.connection import init_db
from api.auth_routes import router as auth_router
from api.player_routes import router as players_router
from api.team_routes import router as teams_router
from api.match_routes import router as matches_router
from api.tournament_routes import router as tournaments_router
from api.scoring_routes import router as analytics_router
from api.admin_routes import router as admin_router
from api.user_routes import router as user_router
from websocket.scoring_ws import router as ws_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize database tables on startup (async — does NOT block event loop)
    await init_db()
    print("✅ CricVision database initialized")
    yield
    print("⚡ CricVision shutting down")


app = FastAPI(
    title="CricVision API",
    description="AI Powered Cricket Analytics & Scoring Platform",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# ─────────────────────────────────────────────
# CORS must be the OUTERMOST middleware so that
# OPTIONS preflight requests are answered before
# GZip or any other layer touches the response.
# In Starlette, the LAST add_middleware call is
# the outermost wrapper — so CORS goes last.
# ─────────────────────────────────────────────
ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3001",
    "http://localhost:3002",
    "http://127.0.0.1:3002",  
    "https://cricvision.vercel.app",
]

# Inner middleware first (GZip compresses the already-CORS-allowed response)
app.add_middleware(GZipMiddleware, minimum_size=1000)

# Outer middleware last (CORS wraps everything, handles OPTIONS immediately)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allow_headers=["*"],
    expose_headers=["*"],
    max_age=600,
)

# ─────────────────────────────────────────────
# Register routers
# ─────────────────────────────────────────────
app.include_router(auth_router)
app.include_router(players_router)
app.include_router(teams_router)
app.include_router(matches_router)
app.include_router(tournaments_router)
app.include_router(analytics_router)
app.include_router(admin_router)
app.include_router(user_router)
app.include_router(ws_router)


@app.get("/", tags=["root"])
async def root():
    return {
        "message": "🏏 CricVision API - AI Powered Cricket Analytics",
        "status": "running",
        "version": "1.0.0",
        "docs": "/docs",
        "redoc": "/redoc",
    }


@app.get("/health", tags=["root"])
async def health_check():
    return {"status": "healthy", "service": "cricvision-backend"}
