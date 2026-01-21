'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import type { Scorecard, ScorecardEntry, ScorecardFrequency } from '@/types';
import { toast } from 'sonner';

interface UseScorecardsOptions {
  teamId?: number;
  ownerId?: number;
}

interface CreateScorecardData {
  name: string;
  description?: string;
  target: number;
  unit: string;
  frequency: ScorecardFrequency;
  is_higher_better: boolean;
  team_id: number;
  owner_id: number;
}

interface UpdateScorecardData {
  name?: string;
  description?: string;
  target?: number;
  unit?: string;
  frequency?: ScorecardFrequency;
  is_higher_better?: boolean;
  is_active?: boolean;
}

interface AddEntryData {
  week_date: string;
  value: number;
  notes?: string;
}

export function useScorecards(options: UseScorecardsOptions = {}) {
  const [scorecards, setScorecards] = useState<Scorecard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchScorecards = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await api.getScorecards(options.teamId);
      setScorecards(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to fetch scorecards';
      setError(message);
      toast.error('Failed to load scorecards');
    } finally {
      setIsLoading(false);
    }
  }, [options.teamId]);

  useEffect(() => {
    fetchScorecards();
  }, [fetchScorecards]);

  const createScorecard = async (data: CreateScorecardData): Promise<Scorecard | null> => {
    try {
      const newScorecard = await api.createScorecard(data);
      // Refetch to get the scorecard with entries array
      const fullScorecard = await api.getScorecard(newScorecard.id);
      setScorecards((prev) => [...prev, fullScorecard]);
      toast.success('Scorecard created successfully');
      return fullScorecard;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create scorecard';
      toast.error(message);
      return null;
    }
  };

  const updateScorecard = async (
    id: number,
    data: UpdateScorecardData
  ): Promise<Scorecard | null> => {
    try {
      const updated = await api.updateScorecard(id, data);
      // Get full scorecard with entries
      const fullScorecard = await api.getScorecard(id);
      setScorecards((prev) =>
        prev.map((sc) => (sc.id === id ? fullScorecard : sc))
      );
      toast.success('Scorecard updated successfully');
      return fullScorecard;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update scorecard';
      toast.error(message);
      return null;
    }
  };

  const deleteScorecard = async (id: number): Promise<boolean> => {
    try {
      await api.deleteScorecard(id);
      setScorecards((prev) => prev.filter((sc) => sc.id !== id));
      toast.success('Scorecard deleted');
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to delete scorecard';
      toast.error(message);
      return false;
    }
  };

  const addEntry = async (
    scorecardId: number,
    data: AddEntryData
  ): Promise<ScorecardEntry | null> => {
    try {
      const entry = await api.addScorecardEntry(scorecardId, data);
      // Refresh the scorecard to get updated entries
      const updatedScorecard = await api.getScorecard(scorecardId);
      setScorecards((prev) =>
        prev.map((sc) => (sc.id === scorecardId ? updatedScorecard : sc))
      );
      toast.success('Entry added successfully');
      return entry;
    } catch (err: unknown) {
      const errObj = err as { response?: { data?: { detail?: string } } };
      const message = errObj.response?.data?.detail || 'Failed to add entry';
      toast.error(message);
      return null;
    }
  };

  const getStats = () => {
    const total = scorecards.length;
    const onTrack = scorecards.filter((sc) => {
      const latestEntry = sc.entries?.[0];
      return latestEntry?.is_on_track ?? false;
    }).length;
    const offTrack = total - onTrack;

    return { total, onTrack, offTrack };
  };

  const getTrend = (scorecard: Scorecard): 'up' | 'down' | 'stable' => {
    const entries = scorecard.entries || [];
    if (entries.length < 2) return 'stable';

    const recent = entries.slice(0, 3);
    const older = entries.slice(3, 6);

    if (older.length === 0) return 'stable';

    const recentAvg = recent.reduce((sum, e) => sum + e.value, 0) / recent.length;
    const olderAvg = older.reduce((sum, e) => sum + e.value, 0) / older.length;

    if (recentAvg > olderAvg * 1.05) return 'up';
    if (recentAvg < olderAvg * 0.95) return 'down';
    return 'stable';
  };

  const isOnTrack = (scorecard: Scorecard): boolean => {
    const latestEntry = scorecard.entries?.[0];
    return latestEntry?.is_on_track ?? true;
  };

  return {
    scorecards,
    isLoading,
    error,
    fetchScorecards,
    createScorecard,
    updateScorecard,
    deleteScorecard,
    addEntry,
    getStats,
    getTrend,
    isOnTrack,
  };
}
