from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from websocket.manager import ws_manager

router = APIRouter()


@router.websocket("/ws/match/{match_id}")
async def match_websocket(websocket: WebSocket, match_id: int):
    await ws_manager.connect(match_id, websocket)
    try:
        # Send initial connection confirmation
        await websocket.send_json({
            "type": "connected",
            "match_id": match_id,
            "viewers": ws_manager.get_connection_count(match_id)
        })
        # Keep connection alive, listen for pings
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(match_id, websocket)
