import type { WSMessage, TimerStatus } from '@/types';

type MessageHandler = (message: WSMessage) => void;

class MeetingWebSocket {
  private ws: WebSocket | null = null;
  private meetingId: number | null = null;
  private token: string | null = null;
  private handlers: Map<string, Set<MessageHandler>> = new Map();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;

  connect(meetingId: number, token: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.meetingId = meetingId;
      this.token = token;

      const wsUrl =
        process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8000';
      const url = `${wsUrl}/api/v1/ws/meetings/${meetingId}?token=${token}`;

      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        console.log('WebSocket connected');
        this.reconnectAttempts = 0;
        resolve();
      };

      this.ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data) as WSMessage;
          this.handleMessage(message);
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error);
        }
      };

      this.ws.onclose = (event) => {
        console.log('WebSocket closed:', event.code, event.reason);
        if (event.code !== 1000 && this.reconnectAttempts < this.maxReconnectAttempts) {
          this.attemptReconnect();
        }
      };

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        reject(error);
      };
    });
  }

  private attemptReconnect() {
    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);

    console.log(
      `Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts}) in ${delay}ms`
    );

    setTimeout(() => {
      if (this.meetingId && this.token) {
        this.connect(this.meetingId, this.token).catch(console.error);
      }
    }, delay);
  }

  disconnect() {
    if (this.ws) {
      this.ws.close(1000, 'Client disconnect');
      this.ws = null;
    }
    this.meetingId = null;
    this.token = null;
    this.handlers.clear();
  }

  private handleMessage(message: WSMessage) {
    const handlers = this.handlers.get(message.type);
    if (handlers) {
      handlers.forEach((handler) => handler(message));
    }

    // Also notify 'all' handlers
    const allHandlers = this.handlers.get('*');
    if (allHandlers) {
      allHandlers.forEach((handler) => handler(message));
    }
  }

  on(type: string, handler: MessageHandler) {
    if (!this.handlers.has(type)) {
      this.handlers.set(type, new Set());
    }
    this.handlers.get(type)!.add(handler);

    // Return unsubscribe function
    return () => {
      this.handlers.get(type)?.delete(handler);
    };
  }

  off(type: string, handler: MessageHandler) {
    this.handlers.get(type)?.delete(handler);
  }

  send(message: WSMessage) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      console.error('WebSocket is not connected');
    }
  }

  // Convenience methods for common message types
  sendChat(content: string) {
    this.send({ type: 'chat', content });
  }

  sendSegueUpdate(personal: string, professional: string) {
    this.send({ type: 'segue_update', personal, professional });
  }

  sendScorecardUpdate(scorecardId: number, value: number, isOnTrack: boolean) {
    this.send({
      type: 'scorecard_update',
      scorecard_id: scorecardId,
      value,
      is_on_track: isOnTrack,
    });
  }

  sendRockUpdate(rockId: number, status: string, completionPercentage: number) {
    this.send({
      type: 'rock_update',
      rock_id: rockId,
      status,
      completion_percentage: completionPercentage,
    });
  }

  sendHeadlineAdd(headlineType: string, content: string) {
    this.send({ type: 'headline_add', headline_type: headlineType, content });
  }

  sendTodoAdd(assigneeId: number, description: string, dueDate: string) {
    this.send({
      type: 'todo_add',
      assignee_id: assigneeId,
      description,
      due_date: dueDate,
    });
  }

  sendTodoComplete(todoId: number, isDone: boolean = true) {
    this.send({ type: 'todo_complete', todo_id: todoId, is_done: isDone });
  }

  sendIssueAdd(title: string, description: string) {
    this.send({ type: 'issue_add', title, description });
  }

  sendIssuePrioritize(issueId: number, rank: number) {
    this.send({ type: 'issue_prioritize', issue_id: issueId, rank });
  }

  sendIssueIDS(issueId: number, phase: 'identify' | 'discuss' | 'solve') {
    this.send({ type: 'issue_ids', issue_id: issueId, phase });
  }

  sendIssueSolve(issueId: number, resolution: string) {
    this.send({ type: 'issue_solve', issue_id: issueId, resolution });
  }

  sendRating(rating: number) {
    this.send({ type: 'rating', rating });
  }

  startTimer(section: string, durationMinutes: number) {
    this.send({
      type: 'start_timer',
      section,
      duration_minutes: durationMinutes,
    });
  }

  stopTimer() {
    this.send({ type: 'stop_timer' });
  }

  ping() {
    this.send({ type: 'ping' });
  }

  get isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }
}

export const meetingWS = new MeetingWebSocket();
