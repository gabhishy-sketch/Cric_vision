from sqlalchemy.orm import sessionmaker
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import declarative_base
import redis.asyncio as aioredis
import os
from dotenv import load_dotenv

load_dotenv()

ASYNC_DATABASE_URL = os.getenv(
    "ASYNC_DATABASE_URL",
    "postgresql+asyncpg://postgres:abhi@localhost:5432/cricvision_db"
)
REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379")

# Async engine for FastAPI — do NOT create sync engine at module level (blocks event loop)
async_engine = create_async_engine(
    ASYNC_DATABASE_URL,
    pool_size=10,
    max_overflow=20,
    pool_timeout=30,
    pool_recycle=1800,
    echo=False,
)

AsyncSessionLocal = sessionmaker(
    async_engine, class_=AsyncSession, expire_on_commit=False
)

Base = declarative_base()

# Redis client — lazily initialized
redis_client = None


async def get_redis():
    global redis_client
    if redis_client is None:
        try:
            redis_client = await aioredis.from_url(
                REDIS_URL, decode_responses=True, socket_connect_timeout=3
            )
        except Exception:
            # Redis is optional — app continues without it
            redis_client = None
    return redis_client


async def get_db():
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()


async def init_db():
    from database.models import Base as ModelBase
    async with async_engine.begin() as conn:
        await conn.run_sync(ModelBase.metadata.create_all, checkfirst=True)
