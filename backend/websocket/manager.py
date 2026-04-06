import json
import asyncio
from typing import Dict, Set
from fastapi import WebSocket


class MatchWebSocketManager:
    def __init__(self):
        # match_id -> set of WebSocket connections
        self.active_connections: Dict[int, Set[WebSocket]] = {}

    async def connect(self, match_id: int, websocket: WebSocket):
        await websocket.accept()
        if match_id not in self.active_connections:
            self.active_connections[match_id] = set()
        self.active_connections[match_id].add(websocket)

    def disconnect(self, match_id: int, websocket: WebSocket):
        if match_id in self.active_connections:
            self.active_connections[match_id].discard(websocket)
            if not self.active_connections[match_id]:
                del self.active_connections[match_id]

    async def broadcast_match(self, match_id: int, data: dict):
        if match_id not in self.active_connections:
            return
        message = json.dumps(data)
        dead_connections = set()
        for websocket in self.active_connections[match_id].copy():
            try:
                await websocket.send_text(message)
            except Exception:
                dead_connections.add(websocket)
        for dead in dead_connections:
            self.active_connections[match_id].discard(dead)

    def get_connection_count(self, match_id: int) -> int:
        return len(self.active_connections.get(match_id, set()))


ws_manager = MatchWebSocketManager()
