import asyncio
from database.connection import async_engine
from sqlalchemy import text

async def fix_db():
    async with async_engine.begin() as conn:
        # Reset alembic version to the previous one
        await conn.execute(text("UPDATE alembic_version SET version_num='4bd1c4c068aa'"))
        
        # Drop the 6 incorrectly created tables
        await conn.execute(text("DROP TABLE IF EXISTS highlights CASCADE"))
        await conn.execute(text("DROP TABLE IF EXISTS player_stats CASCADE"))
        await conn.execute(text("DROP TABLE IF EXISTS match_results CASCADE"))
        await conn.execute(text("DROP TABLE IF EXISTS match_scorers CASCADE"))
        await conn.execute(text("DROP TABLE IF EXISTS match_progress CASCADE"))
        await conn.execute(text("DROP TABLE IF EXISTS innings CASCADE"))

if __name__ == "__main__":
    asyncio.run(fix_db())
