'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import type { Team } from '@/types';
import { toast } from 'sonner';

interface UseTeamsOptions {
  organizationId?: number;
}

interface CreateTeamData {
  organization_id: number;
  name: string;
  meeting_day?: number;
  meeting_time?: string;
}

interface UpdateTeamData {
  name?: string;
  meeting_day?: number;
  meeting_time?: string;
  is_active?: boolean;
}

export function useTeams(options: UseTeamsOptions = {}) {
  const [teams, setTeams] = useState<Team[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTeams = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await api.getTeams(options.organizationId);
      setTeams(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to fetch teams';
      setError(message);
      toast.error('Failed to load teams');
    } finally {
      setIsLoading(false);
    }
  }, [options.organizationId]);

  useEffect(() => {
    fetchTeams();
  }, [fetchTeams]);

  const createTeam = async (data: CreateTeamData): Promise<Team | null> => {
    try {
      const newTeam = await api.createTeam(data);
      setTeams((prev) => [...prev, newTeam]);
      toast.success('Team created successfully');
      return newTeam;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create team';
      toast.error(message);
      return null;
    }
  };

  const updateTeam = async (
    id: number,
    data: UpdateTeamData
  ): Promise<Team | null> => {
    try {
      const updated = await api.updateTeam(id, data);
      setTeams((prev) =>
        prev.map((team) => (team.id === id ? updated : team))
      );
      toast.success('Team updated successfully');
      return updated;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update team';
      toast.error(message);
      return null;
    }
  };

  const deleteTeam = async (id: number): Promise<boolean> => {
    try {
      await api.deleteTeam(id);
      setTeams((prev) => prev.filter((team) => team.id !== id));
      toast.success('Team deleted');
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to delete team';
      toast.error(message);
      return false;
    }
  };

  const getStats = () => {
    const total = teams.length;
    const active = teams.filter((t) => t.is_active).length;
    const inactive = teams.filter((t) => !t.is_active).length;

    return { total, active, inactive };
  };

  return {
    teams,
    isLoading,
    error,
    fetchTeams,
    createTeam,
    updateTeam,
    deleteTeam,
    getStats,
  };
}
