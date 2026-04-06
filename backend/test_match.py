import asyncio
from database.connection import async_engine
from database.models import Match, Team, User, MatchPlayer, Innings, MatchProgress, MatchScorer, BallEvent
from sqlalchemy import select, text
from sqlalchemy.orm import selectinload

async def test_match():
    async with async_engine.begin() as conn:
        print("Testing Match Event-Sourced Flow...")
        match_stmt = select(Match).order_by(Match.id.desc()).limit(1)
        res = await conn.execute(match_stmt)
        match = res.scalar_one_or_none()
        
        if match:
            print(f"Latest Match ID: {match.id}, State: {match.match_state}, Status: {match.status}")
            
            in_stmt = select(Innings).where(Innings.match_id == match.id)
            res = await conn.execute(in_stmt)
            innings = res.scalars().all()
            for i in innings:
                print(f"Innings {i.innings_number}: {i.runs}/{i.wickets} in {i.overs} overs. Target: {i.target}, Completed: {i.is_completed}")
                
            prog_stmt = select(MatchProgress).where(MatchProgress.match_id == match.id)
            res = await conn.execute(prog_stmt)
            prog = res.scalar_one_or_none()
            if prog:
                print(f"Progress: Over {prog.current_over}.{prog.current_ball}, Striker: {prog.striker_id}, Non-striker: {prog.non_striker_id}, Bowler: {prog.current_bowler_id}")
                
            balls_stmt = select(BallEvent).where(BallEvent.match_id == match.id)
            res = await conn.execute(balls_stmt)
            balls = res.scalars().all()
            print(f"Total Balls Recorded: {len(balls)}")

if __name__ == "__main__":
    asyncio.run(test_match())
