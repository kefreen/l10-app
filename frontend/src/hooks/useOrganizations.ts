'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import type { Organization } from '@/types';
import { toast } from 'sonner';

interface CreateOrganizationData {
  name: string;
  timezone?: string;
  settings_json?: Record<string, unknown>;
}

interface UpdateOrganizationData {
  name?: string;
  timezone?: string;
  settings_json?: Record<string, unknown>;
  is_active?: boolean;
}

export function useOrganizations() {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOrganizations = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await api.getOrganizations();
      setOrganizations(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to fetch organizations';
      setError(message);
      toast.error('Failed to load organizations');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrganizations();
  }, [fetchOrganizations]);

  const createOrganization = async (data: CreateOrganizationData): Promise<Organization | null> => {
    try {
      const newOrg = await api.createOrganization(data);
      setOrganizations((prev) => [...prev, newOrg]);
      toast.success('Organization created successfully');
      return newOrg;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create organization';
      toast.error(message);
      return null;
    }
  };

  const updateOrganization = async (
    id: number,
    data: UpdateOrganizationData
  ): Promise<Organization | null> => {
    try {
      const updated = await api.updateOrganization(id, data);
      setOrganizations((prev) =>
        prev.map((org) => (org.id === id ? updated : org))
      );
      toast.success('Organization updated successfully');
      return updated;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update organization';
      toast.error(message);
      return null;
    }
  };

  const deleteOrganization = async (id: number): Promise<boolean> => {
    try {
      await api.deleteOrganization(id);
      setOrganizations((prev) => prev.filter((org) => org.id !== id));
      toast.success('Organization deleted');
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to delete organization';
      toast.error(message);
      return false;
    }
  };

  const getStats = () => {
    const total = organizations.length;
    const active = organizations.filter((o) => o.is_active).length;
    const inactive = organizations.filter((o) => !o.is_active).length;

    return { total, active, inactive };
  };

  return {
    organizations,
    isLoading,
    error,
    fetchOrganizations,
    createOrganization,
    updateOrganization,
    deleteOrganization,
    getStats,
  };
}
