'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import type { User } from '@/types';
import { toast } from 'sonner';

interface UseTeamMembersOptions {
  teamId: number;
}

interface CreateMemberData {
  team_id: number;
  email: string;
  name: string;
  password: string;
  role?: string;
  avatar_url?: string;
}

interface UpdateMemberData {
  name?: string;
  email?: string;
  role?: string;
  avatar_url?: string;
  password?: string;
  is_active?: boolean;
  team_id?: number;
}

export function useTeamMembers(options: UseTeamMembersOptions) {
  const [members, setMembers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMembers = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await api.getTeamMembers(options.teamId);
      setMembers(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to fetch team members';
      setError(message);
      toast.error('Failed to load team members');
    } finally {
      setIsLoading(false);
    }
  }, [options.teamId]);

  useEffect(() => {
    if (options.teamId) {
      fetchMembers();
    }
  }, [options.teamId, fetchMembers]);

  const addMember = async (data: CreateMemberData): Promise<User | null> => {
    try {
      const newMember = await api.createUser(data);
      setMembers((prev) => [...prev, newMember]);
      toast.success('Team member added successfully');
      return newMember;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to add team member';
      toast.error(message);
      return null;
    }
  };

  const updateMember = async (
    id: number,
    data: UpdateMemberData
  ): Promise<User | null> => {
    try {
      const updated = await api.updateUser(id, data);
      setMembers((prev) =>
        prev.map((member) => (member.id === id ? updated : member))
      );
      toast.success('Team member updated successfully');
      return updated;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update team member';
      toast.error(message);
      return null;
    }
  };

  const removeMember = async (id: number): Promise<boolean> => {
    try {
      await api.deleteUser(id);
      setMembers((prev) => prev.filter((member) => member.id !== id));
      toast.success('Team member removed');
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to remove team member';
      toast.error(message);
      return false;
    }
  };

  const changeRole = async (id: number, role: string): Promise<User | null> => {
    return updateMember(id, { role });
  };

  const transferToTeam = async (id: number, newTeamId: number): Promise<User | null> => {
    try {
      const updated = await api.updateUser(id, { team_id: newTeamId });
      setMembers((prev) => prev.filter((member) => member.id !== id));
      toast.success('Member transferred to new team');
      return updated;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to transfer member';
      toast.error(message);
      return null;
    }
  };

  const getStats = () => {
    const total = members.length;
    const admins = members.filter((m) => m.role === 'admin').length;
    const regularMembers = members.filter((m) => m.role === 'member').length;
    const active = members.filter((m) => m.is_active).length;

    return { total, admins, members: regularMembers, active };
  };

  return {
    members,
    isLoading,
    error,
    fetchMembers,
    addMember,
    updateMember,
    removeMember,
    changeRole,
    transferToTeam,
    getStats,
  };
}
