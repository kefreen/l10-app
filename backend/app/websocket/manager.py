import asyncio
import json
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from fastapi import WebSocket


class ConnectionManager:
    """Manages WebSocket connections for meetings."""

    def __init__(self) -> None:
        # meeting_id -> list of (websocket, user_id)
        self.active_connections: Dict[int, List[Tuple[WebSocket, int]]] = {}
        # meeting_id -> timer task
        self.meeting_timers: Dict[int, asyncio.Task[None]] = {}

    async def connect(self, websocket: WebSocket, meeting_id: int, user_id: int) -> None:
        """Accept a new WebSocket connection for a meeting."""
        await websocket.accept()
        if meeting_id not in self.active_connections:
            self.active_connections[meeting_id] = []
        self.active_connections[meeting_id].append((websocket, user_id))

    def disconnect(self, websocket: WebSocket, meeting_id: int) -> None:
        """Remove a WebSocket connection from a meeting."""
        if meeting_id in self.active_connections:
            self.active_connections[meeting_id] = [
                (ws, uid) for ws, uid in self.active_connections[meeting_id]
                if ws != websocket
            ]
            if not self.active_connections[meeting_id]:
                del self.active_connections[meeting_id]

    async def send_personal_message(self, message: Dict[str, Any], websocket: WebSocket) -> None:
        """Send a message to a specific WebSocket."""
        await websocket.send_json(message)

    async def broadcast_to_meeting(self, meeting_id: int, message: Dict[str, Any]) -> None:
        """Broadcast a message to all connections in a meeting."""
        if meeting_id not in self.active_connections:
            return

        disconnected: List[WebSocket] = []
        for websocket, _ in self.active_connections[meeting_id]:
            try:
                await websocket.send_json(message)
            except Exception:
                disconnected.append(websocket)

        # Clean up disconnected clients
        for ws in disconnected:
            self.disconnect(ws, meeting_id)

    async def broadcast_to_meeting_except(
        self, meeting_id: int, message: Dict[str, Any], exclude_user_id: int
    ) -> None:
        """Broadcast a message to all connections except one user."""
        if meeting_id not in self.active_connections:
            return

        disconnected: List[WebSocket] = []
        for websocket, user_id in self.active_connections[meeting_id]:
            if user_id == exclude_user_id:
                continue
            try:
                await websocket.send_json(message)
            except Exception:
                disconnected.append(websocket)

        for ws in disconnected:
            self.disconnect(ws, meeting_id)

    def get_connected_users(self, meeting_id: int) -> List[int]:
        """Get list of user IDs connected to a meeting."""
        if meeting_id not in self.active_connections:
            return []
        return [user_id for _, user_id in self.active_connections[meeting_id]]

    def get_connection_count(self, meeting_id: int) -> int:
        """Get the number of connections for a meeting."""
        if meeting_id not in self.active_connections:
            return 0
        return len(self.active_connections[meeting_id])


class MeetingTimer:
    """Manages section timers for L10 meetings."""

    def __init__(self, manager: ConnectionManager) -> None:
        self.manager = manager
        self.active_timers: Dict[int, Dict[str, Any]] = {}

    async def start_section_timer(
        self,
        meeting_id: int,
        section_type: str,
        duration_minutes: int,
    ) -> None:
        """Start a timer for a meeting section."""
        # Cancel existing timer if any
        if meeting_id in self.active_timers:
            await self.stop_timer(meeting_id)

        end_time = datetime.now(timezone.utc).timestamp() + (duration_minutes * 60)

        self.active_timers[meeting_id] = {
            "section_type": section_type,
            "duration_minutes": duration_minutes,
            "end_time": end_time,
            "task": asyncio.create_task(
                self._run_timer(meeting_id, section_type, duration_minutes)
            ),
        }

        # Broadcast timer start
        await self.manager.broadcast_to_meeting(
            meeting_id,
            {
                "type": "timer_start",
                "section": section_type,
                "duration_minutes": duration_minutes,
                "end_time": end_time,
            },
        )

    async def _run_timer(
        self, meeting_id: int, section_type: str, duration_minutes: int
    ) -> None:
        """Run the timer and send warnings."""
        total_seconds = duration_minutes * 60
        warning_thresholds = [60, 30, 10]  # seconds before end

        elapsed = 0
        while elapsed < total_seconds:
            await asyncio.sleep(1)
            elapsed += 1
            remaining = total_seconds - elapsed

            # Send warnings at specific thresholds
            if remaining in warning_thresholds:
                await self.manager.broadcast_to_meeting(
                    meeting_id,
                    {
                        "type": "timer_warning",
                        "section": section_type,
                        "remaining_seconds": remaining,
                    },
                )

        # Timer completed
        await self.manager.broadcast_to_meeting(
            meeting_id,
            {
                "type": "timer_end",
                "section": section_type,
            },
        )

        # Clean up
        if meeting_id in self.active_timers:
            del self.active_timers[meeting_id]

    async def stop_timer(self, meeting_id: int) -> None:
        """Stop an active timer."""
        if meeting_id in self.active_timers:
            timer_data = self.active_timers[meeting_id]
            if timer_data["task"] and not timer_data["task"].done():
                timer_data["task"].cancel()
                try:
                    await timer_data["task"]
                except asyncio.CancelledError:
                    pass
            del self.active_timers[meeting_id]

    def get_timer_status(self, meeting_id: int) -> Optional[Dict[str, Any]]:
        """Get the current timer status for a meeting."""
        if meeting_id not in self.active_timers:
            return None

        timer_data = self.active_timers[meeting_id]
        remaining = max(0, timer_data["end_time"] - datetime.now(timezone.utc).timestamp())

        return {
            "section_type": timer_data["section_type"],
            "duration_minutes": timer_data["duration_minutes"],
            "remaining_seconds": int(remaining),
            "end_time": timer_data["end_time"],
        }


# Global instances
connection_manager = ConnectionManager()
meeting_timer = MeetingTimer(connection_manager)
