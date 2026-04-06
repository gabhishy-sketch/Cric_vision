import asyncio
from database.connection import async_engine
from database.models import Base, Innings, MatchProgress, MatchScorer, MatchResult, PlayerStats, Highlight

async def drop_tables():
    async with async_engine.begin() as conn:
        # Drop tables so alembic can detect them properly
        tables_to_drop = [
            Highlight.__table__,
            PlayerStats.__table__,
            MatchResult.__table__,
            MatchScorer.__table__,
            MatchProgress.__table__,
            Innings.__table__,
        ]
        await conn.run_sync(Base.metadata.drop_all, tables=tables_to_drop)

if __name__ == "__main__":
    asyncio.run(drop_tables())
