'use client';

import { useState } from 'react';
import {
  Plus,
  Users,
  Calendar,
  Clock,
  Loader2,
  AlertCircle,
  MoreHorizontal,
  Edit3,
  Trash2,
  X,
  Check,
  XCircle,
  Building2,
} from 'lucide-react';
import { useTeams } from '@/hooks/useTeams';
import { useOrganizations } from '@/hooks/useOrganizations';
import { cn, formatDate } from '@/lib/utils';
import type { Team } from '@/types';

const DAYS_OF_WEEK = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
];

export default function TeamsPage() {
  const {
    teams,
    isLoading,
    error,
    fetchTeams,
    createTeam,
    updateTeam,
    deleteTeam,
    getStats,
  } = useTeams();

  const { organizations } = useOrganizations();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);
  const [actionMenuOpen, setActionMenuOpen] = useState<number | null>(null);
  const [filterOrgId, setFilterOrgId] = useState<number | 'all'>('all');

  const stats = getStats();

  const filteredTeams = teams.filter(
    (t) => filterOrgId === 'all' || t.organization_id === filterOrgId
  );

  const getOrgName = (orgId: number) => {
    const org = organizations.find((o) => o.id === orgId);
    return org?.name || `Organization #${orgId}`;
  };

  const getDayName = (day: number) => {
    return DAYS_OF_WEEK.find((d) => d.value === day)?.label || 'Unknown';
  };

  const handleDelete = async (id: number) => {
    const success = await deleteTeam(id);
    if (success) {
      setShowDeleteConfirm(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-danger-50 border border-danger-200 rounded-lg p-6 text-center">
        <AlertCircle className="w-12 h-12 text-danger-600 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-danger-800 mb-2">Failed to load teams</h3>
        <p className="text-danger-600 mb-4">{error}</p>
        <button onClick={fetchTeams} className="btn-primary">
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Teams</h1>
          <p className="text-gray-600">Manage your teams</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          New Team
        </button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Total Teams</p>
          <p className="text-2xl font-bold">{stats.total}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Active</p>
          <p className="text-2xl font-bold text-success-600">{stats.active}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Inactive</p>
          <p className="text-2xl font-bold text-gray-500">{stats.inactive}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4 mb-6">
        <label className="text-sm font-medium text-gray-700">Filter by Organization:</label>
        <select
          value={filterOrgId}
          onChange={(e) =>
            setFilterOrgId(e.target.value === 'all' ? 'all' : parseInt(e.target.value))
          }
          className="input w-auto"
        >
          <option value="all">All Organizations</option>
          {organizations.map((org) => (
            <option key={org.id} value={org.id}>
              {org.name}
            </option>
          ))}
        </select>
      </div>

      {/* Teams List */}
      <div className="space-y-4">
        {filteredTeams.map((team) => (
          <div
            key={team.id}
            className={cn(
              'card relative',
              actionMenuOpen === team.id && 'z-30'
            )}
          >
            <div className="flex items-start gap-4">
              <div className="p-3 bg-blue-100 rounded-xl flex-shrink-0">
                <Users className="w-6 h-6 text-blue-600" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-gray-900">{team.name}</h3>
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-full text-xs font-medium',
                      team.is_active
                        ? 'bg-success-100 text-success-700'
                        : 'bg-gray-100 text-gray-600'
                    )}
                  >
                    {team.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-gray-500">
                  <span className="flex items-center gap-1">
                    <Building2 className="w-4 h-4" />
                    {getOrgName(team.organization_id)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    {getDayName(team.meeting_day)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    {team.meeting_time}
                  </span>
                  <span>Created: {formatDate(team.created_at)}</span>
                </div>
              </div>

              {/* Actions Menu */}
              <div className="relative">
                <button
                  onClick={() =>
                    setActionMenuOpen(actionMenuOpen === team.id ? null : team.id)
                  }
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <MoreHorizontal className="w-5 h-5 text-gray-400" />
                </button>

                {actionMenuOpen === team.id && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setActionMenuOpen(null)}
                    />
                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50">
                      <button
                        onClick={() => {
                          setEditingTeam(team);
                          setShowCreateModal(true);
                          setActionMenuOpen(null);
                        }}
                        className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                      >
                        <Edit3 className="w-4 h-4" />
                        Edit
                      </button>
                      <button
                        onClick={async () => {
                          await updateTeam(team.id, { is_active: !team.is_active });
                          setActionMenuOpen(null);
                        }}
                        className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                      >
                        {team.is_active ? (
                          <>
                            <XCircle className="w-4 h-4" />
                            Deactivate
                          </>
                        ) : (
                          <>
                            <Check className="w-4 h-4" />
                            Activate
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => {
                          setShowDeleteConfirm(team.id);
                          setActionMenuOpen(null);
                        }}
                        className="w-full px-4 py-2 text-left text-sm text-danger-600 hover:bg-danger-50 flex items-center gap-2"
                      >
                        <Trash2 className="w-4 h-4" />
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        ))}

        {/* Empty State */}
        {filteredTeams.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <Users className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <p className="mb-2">No teams found.</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="text-primary-600 hover:text-primary-700 font-medium"
            >
              Create the first team
            </button>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {showCreateModal && (
        <TeamModal
          team={editingTeam}
          organizations={organizations}
          onClose={() => {
            setShowCreateModal(false);
            setEditingTeam(null);
          }}
          onCreate={createTeam}
          onUpdate={updateTeam}
        />
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Delete Team</h3>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete this team? All members will lose access. This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowDeleteConfirm(null)} className="btn-secondary">
                Cancel
              </button>
              <button
                onClick={() => handleDelete(showDeleteConfirm)}
                className="bg-danger-600 hover:bg-danger-700 text-white px-4 py-2 rounded-lg font-medium"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Team Modal Component
interface TeamModalProps {
  team: Team | null;
  organizations: { id: number; name: string }[];
  onClose: () => void;
  onCreate: (data: {
    organization_id: number;
    name: string;
    meeting_day?: number;
    meeting_time?: string;
  }) => Promise<Team | null>;
  onUpdate: (id: number, data: Partial<Team>) => Promise<Team | null>;
}

function TeamModal({
  team,
  organizations,
  onClose,
  onCreate,
  onUpdate,
}: TeamModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: team?.name || '',
    organization_id: team?.organization_id || organizations[0]?.id || 0,
    meeting_day: team?.meeting_day ?? 1,
    meeting_time: team?.meeting_time || '09:00',
  });
  const [errors, setErrors] = useState<{ name?: string; organization_id?: string }>({});

  const validateForm = () => {
    const newErrors: { name?: string; organization_id?: string } = {};
    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    }
    if (!formData.organization_id) {
      newErrors.organization_id = 'Organization is required';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      if (team) {
        await onUpdate(team.id, {
          name: formData.name,
          meeting_day: formData.meeting_day,
          meeting_time: formData.meeting_time,
        });
      } else {
        await onCreate({
          organization_id: formData.organization_id,
          name: formData.name,
          meeting_day: formData.meeting_day,
          meeting_time: formData.meeting_time,
        });
      }
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold text-gray-900">
            {team ? 'Edit Team' : 'Create Team'}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Team Name
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className={cn('input w-full', errors.name && 'border-danger-500')}
              placeholder="Enter team name"
            />
            {errors.name && (
              <p className="mt-1 text-sm text-danger-600">{errors.name}</p>
            )}
          </div>

          {!team && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Organization
              </label>
              <select
                value={formData.organization_id}
                onChange={(e) =>
                  setFormData({ ...formData, organization_id: parseInt(e.target.value) })
                }
                className={cn('input w-full', errors.organization_id && 'border-danger-500')}
              >
                <option value="">Select Organization</option>
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
              {errors.organization_id && (
                <p className="mt-1 text-sm text-danger-600">{errors.organization_id}</p>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Meeting Day
              </label>
              <select
                value={formData.meeting_day}
                onChange={(e) =>
                  setFormData({ ...formData, meeting_day: parseInt(e.target.value) })
                }
                className="input w-full"
              >
                {DAYS_OF_WEEK.map((day) => (
                  <option key={day.value} value={day.value}>
                    {day.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Meeting Time
              </label>
              <input
                type="time"
                value={formData.meeting_time}
                onChange={(e) => setFormData({ ...formData, meeting_time: e.target.value })}
                className="input w-full"
              />
            </div>
          </div>

          <div className="flex gap-3 justify-end pt-4">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Saving...
                </>
              ) : team ? (
                'Update Team'
              ) : (
                'Create Team'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
