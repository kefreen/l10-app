'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import type { Rock, RockStatus } from '@/types';
import { toast } from 'sonner';

interface UseRocksOptions {
  teamId?: number;
  quarter?: string;
}

interface CreateRockData {
  title: string;
  description?: string;
  quarter: string;
  due_date: string;
  team_id: number;
  owner_id: number;
  status?: RockStatus;
  completion_percentage?: number;
}

interface UpdateRockData {
  title?: string;
  description?: string;
  quarter?: string;
  due_date?: string;
  status?: RockStatus;
  completion_percentage?: number;
  is_active?: boolean;
}

export function useRocks(options: UseRocksOptions = {}) {
  const [rocks, setRocks] = useState<Rock[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRocks = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await api.getRocks(options.teamId, options.quarter);
      setRocks(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to fetch rocks';
      setError(message);
      toast.error('Failed to load rocks');
    } finally {
      setIsLoading(false);
    }
  }, [options.teamId, options.quarter]);

  useEffect(() => {
    fetchRocks();
  }, [fetchRocks]);

  const createRock = async (rockData: CreateRockData): Promise<Rock | null> => {
    try {
      const newRock = await api.createRock(rockData);
      setRocks((prev) => [...prev, newRock]);
      toast.success('Rock created successfully');
      return newRock;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create rock';
      toast.error(message);
      return null;
    }
  };

  const updateRock = async (id: number, rockData: UpdateRockData): Promise<Rock | null> => {
    try {
      const updatedRock = await api.updateRock(id, rockData);
      setRocks((prev) =>
        prev.map((rock) => (rock.id === id ? updatedRock : rock))
      );
      toast.success('Rock updated successfully');
      return updatedRock;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update rock';
      toast.error(message);
      return null;
    }
  };

  const updateRockStatus = async (
    id: number,
    status: RockStatus,
    completionPercentage?: number
  ): Promise<Rock | null> => {
    try {
      const updatedRock = await api.updateRockStatus(id, status, completionPercentage);
      setRocks((prev) =>
        prev.map((rock) => (rock.id === id ? updatedRock : rock))
      );
      toast.success('Status updated');
      return updatedRock;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update status';
      toast.error(message);
      return null;
    }
  };

  const deleteRock = async (id: number): Promise<boolean> => {
    try {
      await api.deleteRock(id);
      setRocks((prev) => prev.filter((rock) => rock.id !== id));
      toast.success('Rock deleted');
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to delete rock';
      toast.error(message);
      return false;
    }
  };

  const getStats = () => {
    return {
      total: rocks.length,
      onTrack: rocks.filter((r) => r.status === 'on_track').length,
      atRisk: rocks.filter((r) => r.status === 'at_risk').length,
      offTrack: rocks.filter((r) => r.status === 'off_track').length,
      completed: rocks.filter((r) => r.status === 'completed').length,
      dropped: rocks.filter((r) => r.status === 'dropped').length,
    };
  };

  return {
    rocks,
    isLoading,
    error,
    fetchRocks,
    createRock,
    updateRock,
    updateRockStatus,
    deleteRock,
    getStats,
  };
}
