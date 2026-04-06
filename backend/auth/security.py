import os
from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

SECRET_KEY = os.getenv("SECRET_KEY", "cricvision-secret-key-change-in-production-2024")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", 10080))

# Use bcrypt scheme; truncation_error=False tells newer passlib/bcrypt
# not to raise ValueError — we handle the 72-byte limit ourselves below.
pwd_context = CryptContext(
    schemes=["bcrypt"],
    deprecated="auto",
    bcrypt__rounds=12,
)


class TokenData(BaseModel):
    username: Optional[str] = None
    user_id: Optional[int] = None
    role: Optional[str] = None


def _safe_encode(password: str) -> bytes:
    """
    bcrypt only processes the first 72 bytes of a password.
    We truncate to 72 bytes ourselves to avoid ValueError from
    newer bcrypt (>=4.0) and to ensure hash/verify are consistent.

    We truncate at byte level, not character level, to handle
    multi-byte UTF-8 sequences safely — the [:72] slice on bytes
    may cut a multi-byte char; we then decode with 'ignore' to
    drop the incomplete trailing bytes only if needed.
    """
    encoded = password.encode("utf-8")
    if len(encoded) <= 72:
        return encoded
    # Truncate to 72 bytes then re-encode cleanly
    truncated = encoded[:72]
    # Remove any trailing incomplete UTF-8 sequence
    try:
        truncated.decode("utf-8")
    except UnicodeDecodeError:
        # Walk back until we have valid UTF-8
        while truncated:
            try:
                truncated.decode("utf-8")
                break
            except UnicodeDecodeError:
                truncated = truncated[:-1]
    return truncated


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against a bcrypt hash."""
    safe = _safe_encode(plain_password)
    return pwd_context.verify(safe, hashed_password)


def get_password_hash(password: str) -> str:
    """Hash a password using bcrypt (safe up to 72 bytes)."""
    safe = _safe_encode(password)
    return pwd_context.hash(safe)


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def decode_token(token: str) -> Optional[TokenData]:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        user_id: int = payload.get("user_id")
        role: str = payload.get("role")
        if username is None:
            return None
        return TokenData(username=username, user_id=user_id, role=role)
    except JWTError:
        return None
