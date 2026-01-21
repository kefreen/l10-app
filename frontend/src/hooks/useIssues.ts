'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import type { Issue, IssuePriority, IssueStatus } from '@/types';
import { toast } from 'sonner';

interface UseIssuesOptions {
  teamId?: number;
  status?: IssueStatus;
}

interface CreateIssueData {
  title: string;
  description?: string;
  team_id: number;
  created_by: number;
  priority?: IssuePriority;
}

interface UpdateIssueData {
  title?: string;
  description?: string;
  priority?: IssuePriority;
  status?: IssueStatus;
}

export function useIssues(options: UseIssuesOptions = {}) {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchIssues = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await api.getIssues(options.teamId, options.status);
      setIssues(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to fetch issues';
      setError(message);
      toast.error('Failed to load issues');
    } finally {
      setIsLoading(false);
    }
  }, [options.teamId, options.status]);

  useEffect(() => {
    fetchIssues();
  }, [fetchIssues]);

  const createIssue = async (data: CreateIssueData): Promise<Issue | null> => {
    try {
      const newIssue = await api.createIssue(data);
      setIssues((prev) => [newIssue, ...prev]);
      toast.success('Issue created successfully');
      return newIssue;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create issue';
      toast.error(message);
      return null;
    }
  };

  const updateIssue = async (
    id: number,
    data: UpdateIssueData
  ): Promise<Issue | null> => {
    try {
      const updated = await api.updateIssue(id, data);
      setIssues((prev) =>
        prev.map((issue) => (issue.id === id ? updated : issue))
      );
      toast.success('Issue updated successfully');
      return updated;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update issue';
      toast.error(message);
      return null;
    }
  };

  const deleteIssue = async (id: number): Promise<boolean> => {
    try {
      await api.deleteIssue(id);
      setIssues((prev) => prev.filter((issue) => issue.id !== id));
      toast.success('Issue deleted');
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to delete issue';
      toast.error(message);
      return false;
    }
  };

  const prioritizeIssue = async (
    id: number,
    priority: IssuePriority,
    rank?: number
  ): Promise<Issue | null> => {
    try {
      const updated = await api.prioritizeIssue(id, priority, rank);
      setIssues((prev) =>
        prev.map((issue) => (issue.id === id ? updated : issue))
      );
      toast.success('Priority updated');
      return updated;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update priority';
      toast.error(message);
      return null;
    }
  };

  const solveIssue = async (
    id: number,
    resolution: string
  ): Promise<Issue | null> => {
    try {
      const updated = await api.solveIssue(id, resolution);
      setIssues((prev) =>
        prev.map((issue) => (issue.id === id ? updated : issue))
      );
      toast.success('Issue marked as solved');
      return updated;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to solve issue';
      toast.error(message);
      return null;
    }
  };

  const getStats = () => {
    const total = issues.length;
    const open = issues.filter((i) => i.status === 'open').length;
    const inProgress = issues.filter((i) => i.status === 'in_progress').length;
    const solved = issues.filter((i) => i.status === 'solved').length;
    const dropped = issues.filter((i) => i.status === 'dropped').length;
    const highPriority = issues.filter((i) => i.priority === 'high').length;

    return { total, open, inProgress, solved, dropped, highPriority };
  };

  return {
    issues,
    isLoading,
    error,
    fetchIssues,
    createIssue,
    updateIssue,
    deleteIssue,
    prioritizeIssue,
    solveIssue,
    getStats,
  };
}
