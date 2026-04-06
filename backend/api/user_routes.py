from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from database.connection import get_db
from database.models import User

router = APIRouter(prefix="/api/users", tags=["Users"])

@router.get("/search")
async def search_users(q: str = Query(..., min_length=1), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(User).where(
            (User.full_name.ilike(f"%{q}%")) |
            (User.username.ilike(f"%{q}%")) |
            (User.phone.ilike(f"%{q}%"))
        ).limit(10)
    )
    users = result.scalars().all()  

    return [  
        {  
            "id": user.id,  
            "name": user.full_name or user.username,  
            "phone": user.phone  
        }  
        for user in users  
    ]
