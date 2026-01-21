'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import type { User } from '@/types';

export function useUsers(teamId?: number) {
  const [users, setUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCurrentUser = useCallback(async () => {
    try {
      const user = await api.getCurrentUser();
      setCurrentUser(user);
      return user;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to fetch current user';
      setError(message);
      return null;
    }
  }, []);

  const fetchTeamMembers = useCallback(async (tId: number) => {
    try {
      const members = await api.getTeamMembers(tId);
      setUsers(members);
      return members;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to fetch team members';
      setError(message);
      return [];
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      setIsLoading(true);
      const user = await fetchCurrentUser();
      if (user) {
        const tId = teamId || user.team_id;
        await fetchTeamMembers(tId);
      }
      setIsLoading(false);
    };
    init();
  }, [teamId, fetchCurrentUser, fetchTeamMembers]);

  return {
    users,
    currentUser,
    isLoading,
    error,
    fetchTeamMembers,
    fetchCurrentUser,
  };
}
