from datetime import datetime, timezone
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db
from app.core.security import decode_token
from app.models.meeting import Meeting, MeetingStatus
from app.models.user import User
from app.websocket.manager import connection_manager, meeting_timer

router = APIRouter()


async def get_user_from_token(
    db: AsyncSession,
    token: str,
) -> Optional[User]:
    """Validate token and return user."""
    payload = decode_token(token)
    if not payload or payload.get("type") != "access":
        return None

    user_id = payload.get("sub")
    if not user_id:
        return None

    result = await db.execute(select(User).where(User.id == int(user_id)))
    return result.scalar_one_or_none()


@router.websocket("/ws/meetings/{meeting_id}")
async def meeting_websocket(
    websocket: WebSocket,
    meeting_id: int,
    token: str = Query(...),
    db: AsyncSession = Depends(get_db),
) -> None:
    """WebSocket endpoint for real-time meeting updates."""
    # Authenticate user
    user = await get_user_from_token(db, token)
    if not user:
        await websocket.close(code=4001, reason="Unauthorized")
        return

    # Verify meeting exists and is accessible
    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    meeting = result.scalar_one_or_none()
    if not meeting:
        await websocket.close(code=4004, reason="Meeting not found")
        return

    # Connect to meeting
    await connection_manager.connect(websocket, meeting_id, user.id)

    # Send initial state
    await websocket.send_json({
        "type": "connected",
        "meeting_id": meeting_id,
        "user_id": user.id,
        "meeting_status": meeting.status.value,
        "current_section": meeting.current_section.value if meeting.current_section else None,
        "connected_users": connection_manager.get_connected_users(meeting_id),
        "timer_status": meeting_timer.get_timer_status(meeting_id),
    })

    # Notify others of new connection
    await connection_manager.broadcast_to_meeting_except(
        meeting_id,
        {
            "type": "user_joined",
            "user_id": user.id,
            "user_name": user.name,
            "connected_count": connection_manager.get_connection_count(meeting_id),
        },
        user.id,
    )

    try:
        while True:
            # Receive and process messages
            data = await websocket.receive_json()
            await handle_message(websocket, meeting_id, user, data, db)
    except WebSocketDisconnect:
        connection_manager.disconnect(websocket, meeting_id)
        # Notify others of disconnection
        await connection_manager.broadcast_to_meeting(
            meeting_id,
            {
                "type": "user_left",
                "user_id": user.id,
                "user_name": user.name,
                "connected_count": connection_manager.get_connection_count(meeting_id),
            },
        )


async def handle_message(
    websocket: WebSocket,
    meeting_id: int,
    user: User,
    data: Dict[str, Any],
    db: AsyncSession,
) -> None:
    """Handle incoming WebSocket messages."""
    message_type = data.get("type")

    if message_type == "ping":
        await websocket.send_json({"type": "pong"})

    elif message_type == "chat":
        # Broadcast chat message to all participants
        await connection_manager.broadcast_to_meeting(
            meeting_id,
            {
                "type": "chat",
                "user_id": user.id,
                "user_name": user.name,
                "content": data.get("content", ""),
                "timestamp": datetime.now(timezone.utc).isoformat(),
            },
        )

    elif message_type == "segue_update":
        # User sharing their personal/professional update
        await connection_manager.broadcast_to_meeting(
            meeting_id,
            {
                "type": "segue_update",
                "user_id": user.id,
                "user_name": user.name,
                "personal": data.get("personal", ""),
                "professional": data.get("professional", ""),
            },
        )

    elif message_type == "scorecard_update":
        # Scorecard value update during review
        await connection_manager.broadcast_to_meeting(
            meeting_id,
            {
                "type": "scorecard_update",
                "user_id": user.id,
                "scorecard_id": data.get("scorecard_id"),
                "value": data.get("value"),
                "is_on_track": data.get("is_on_track"),
            },
        )

    elif message_type == "rock_update":
        # Rock status update
        await connection_manager.broadcast_to_meeting(
            meeting_id,
            {
                "type": "rock_update",
                "user_id": user.id,
                "rock_id": data.get("rock_id"),
                "status": data.get("status"),
                "completion_percentage": data.get("completion_percentage"),
            },
        )

    elif message_type == "headline_add":
        # New headline added
        await connection_manager.broadcast_to_meeting(
            meeting_id,
            {
                "type": "headline_add",
                "user_id": user.id,
                "user_name": user.name,
                "headline_type": data.get("headline_type"),
                "content": data.get("content"),
            },
        )

    elif message_type == "todo_add":
        # New todo added
        await connection_manager.broadcast_to_meeting(
            meeting_id,
            {
                "type": "todo_add",
                "user_id": user.id,
                "assignee_id": data.get("assignee_id"),
                "description": data.get("description"),
                "due_date": data.get("due_date"),
            },
        )

    elif message_type == "todo_complete":
        # Todo marked complete
        await connection_manager.broadcast_to_meeting(
            meeting_id,
            {
                "type": "todo_complete",
                "todo_id": data.get("todo_id"),
                "is_done": data.get("is_done", True),
            },
        )

    elif message_type == "issue_add":
        # Issue added to IDS list
        await connection_manager.broadcast_to_meeting(
            meeting_id,
            {
                "type": "issue_add",
                "user_id": user.id,
                "title": data.get("title"),
                "description": data.get("description"),
            },
        )

    elif message_type == "issue_prioritize":
        # Issue priority changed
        await connection_manager.broadcast_to_meeting(
            meeting_id,
            {
                "type": "issue_prioritize",
                "issue_id": data.get("issue_id"),
                "rank": data.get("rank"),
            },
        )

    elif message_type == "issue_ids":
        # IDS process started for an issue
        await connection_manager.broadcast_to_meeting(
            meeting_id,
            {
                "type": "issue_ids",
                "issue_id": data.get("issue_id"),
                "phase": data.get("phase"),  # "identify", "discuss", "solve"
            },
        )

    elif message_type == "issue_solve":
        # Issue solved
        await connection_manager.broadcast_to_meeting(
            meeting_id,
            {
                "type": "issue_solve",
                "issue_id": data.get("issue_id"),
                "resolution": data.get("resolution"),
            },
        )

    elif message_type == "section_advance":
        # Request to advance to next section (facilitator action)
        result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
        meeting = result.scalar_one_or_none()
        if meeting and meeting.current_section:
            await connection_manager.broadcast_to_meeting(
                meeting_id,
                {
                    "type": "section_change",
                    "previous_section": meeting.current_section.value,
                    "current_section": data.get("next_section"),
                    "initiated_by": user.id,
                },
            )

    elif message_type == "rating":
        # Meeting rating from a participant
        await connection_manager.broadcast_to_meeting(
            meeting_id,
            {
                "type": "rating",
                "user_id": user.id,
                "rating": data.get("rating"),
            },
        )

    elif message_type == "start_timer":
        # Start section timer
        section = data.get("section")
        duration = data.get("duration_minutes", 5)
        await meeting_timer.start_section_timer(meeting_id, section, duration)

    elif message_type == "stop_timer":
        # Stop section timer
        await meeting_timer.stop_timer(meeting_id)
        await connection_manager.broadcast_to_meeting(
            meeting_id,
            {"type": "timer_stopped"},
        )

    else:
        # Unknown message type
        await websocket.send_json({
            "type": "error",
            "message": f"Unknown message type: {message_type}",
        })
