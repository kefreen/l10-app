'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import type { Meeting, MeetingStatus } from '@/types';
import { toast } from 'sonner';

interface UseMeetingsOptions {
  teamId?: number;
  status?: MeetingStatus;
}

interface CreateMeetingData {
  team_id: number;
  scheduled_at: string;
}

interface UpdateMeetingData {
  scheduled_at?: string;
  status?: MeetingStatus;
  rating_avg?: number;
  notes_ai?: string;
}

export function useMeetings(options: UseMeetingsOptions = {}) {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMeetings = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await api.getMeetings(options.teamId, options.status);
      setMeetings(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to fetch meetings';
      setError(message);
      toast.error('Failed to load meetings');
    } finally {
      setIsLoading(false);
    }
  }, [options.teamId, options.status]);

  useEffect(() => {
    fetchMeetings();
  }, [fetchMeetings]);

  const getMeeting = async (id: number): Promise<Meeting | null> => {
    try {
      return await api.getMeeting(id);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to fetch meeting';
      toast.error(message);
      return null;
    }
  };

  const createMeeting = async (meetingData: CreateMeetingData): Promise<Meeting | null> => {
    try {
      const newMeeting = await api.createMeeting(meetingData);
      setMeetings((prev) => [newMeeting, ...prev]);
      toast.success('Meeting scheduled successfully');
      return newMeeting;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to schedule meeting';
      toast.error(message);
      return null;
    }
  };

  const updateMeeting = async (
    id: number,
    meetingData: UpdateMeetingData
  ): Promise<Meeting | null> => {
    try {
      const updatedMeeting = await api.updateMeeting(id, meetingData);
      setMeetings((prev) =>
        prev.map((meeting) => (meeting.id === id ? updatedMeeting : meeting))
      );
      toast.success('Meeting updated successfully');
      return updatedMeeting;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update meeting';
      toast.error(message);
      return null;
    }
  };

  const deleteMeeting = async (id: number): Promise<boolean> => {
    try {
      await api.deleteMeeting(id);
      setMeetings((prev) => prev.filter((meeting) => meeting.id !== id));
      toast.success('Meeting deleted');
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to delete meeting';
      toast.error(message);
      return false;
    }
  };

  const startMeeting = async (id: number): Promise<Meeting | null> => {
    try {
      const startedMeeting = await api.startMeeting(id);
      setMeetings((prev) =>
        prev.map((meeting) => (meeting.id === id ? startedMeeting : meeting))
      );
      toast.success('Meeting started');
      return startedMeeting;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to start meeting';
      toast.error(message);
      return null;
    }
  };

  const advanceSection = async (id: number): Promise<Meeting | null> => {
    try {
      const updatedMeeting = await api.advanceMeetingSection(id);
      setMeetings((prev) =>
        prev.map((meeting) => (meeting.id === id ? updatedMeeting : meeting))
      );
      return updatedMeeting;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to advance section';
      toast.error(message);
      return null;
    }
  };

  const endMeeting = async (id: number, rating?: number): Promise<Meeting | null> => {
    try {
      const endedMeeting = await api.endMeeting(id, rating);
      setMeetings((prev) =>
        prev.map((meeting) => (meeting.id === id ? endedMeeting : meeting))
      );
      toast.success('Meeting ended');
      return endedMeeting;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to end meeting';
      toast.error(message);
      return null;
    }
  };

  const getMeetingNotes = async (id: number): Promise<string | null> => {
    try {
      const response = await api.getMeetingNotes(id);
      return response.notes;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to fetch meeting notes';
      toast.error(message);
      return null;
    }
  };

  const getStats = () => {
    return {
      total: meetings.length,
      scheduled: meetings.filter((m) => m.status === 'scheduled').length,
      inProgress: meetings.filter((m) => m.status === 'in_progress').length,
      completed: meetings.filter((m) => m.status === 'completed').length,
      cancelled: meetings.filter((m) => m.status === 'cancelled').length,
      avgRating:
        meetings.filter((m) => m.rating_avg !== null).length > 0
          ? meetings
              .filter((m) => m.rating_avg !== null)
              .reduce((sum, m) => sum + (m.rating_avg || 0), 0) /
            meetings.filter((m) => m.rating_avg !== null).length
          : null,
    };
  };

  return {
    meetings,
    isLoading,
    error,
    fetchMeetings,
    getMeeting,
    createMeeting,
    updateMeeting,
    deleteMeeting,
    startMeeting,
    advanceSection,
    endMeeting,
    getMeetingNotes,
    getStats,
  };
}
