'use client';

import { useState } from 'react';
import {
  Plus,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowUp,
  ArrowDown,
  Minus,
  Loader2,
  AlertCircle,
  MoreHorizontal,
  Edit3,
  Trash2,
  X,
  CheckSquare,
  XCircle,
} from 'lucide-react';
import { useIssues } from '@/hooks/useIssues';
import { useUsers } from '@/hooks/useUsers';
import { cn, formatDate } from '@/lib/utils';
import type { Issue, IssuePriority, IssueStatus } from '@/types';

export default function IssuesPage() {
  const { currentUser, users } = useUsers();
  const {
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
  } = useIssues();

  const [filterStatus, setFilterStatus] = useState<IssueStatus | 'all'>('all');
  const [filterPriority, setFilterPriority] = useState<IssuePriority | 'all'>('all');
  const [sortBy, setSortBy] = useState<'priority' | 'rank' | 'date'>('priority');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingIssue, setEditingIssue] = useState<Issue | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);
  const [showSolveModal, setShowSolveModal] = useState<Issue | null>(null);
  const [actionMenuOpen, setActionMenuOpen] = useState<number | null>(null);

  const stats = getStats();

  const getPriorityConfig = (priority: IssuePriority) => {
    switch (priority) {
      case 'high':
        return {
          label: 'High',
          bgColor: 'bg-danger-100',
          textColor: 'text-danger-700',
          icon: ArrowUp,
        };
      case 'medium':
        return {
          label: 'Medium',
          bgColor: 'bg-warning-100',
          textColor: 'text-warning-700',
          icon: Minus,
        };
      case 'low':
        return {
          label: 'Low',
          bgColor: 'bg-gray-100',
          textColor: 'text-gray-700',
          icon: ArrowDown,
        };
    }
  };

  const getStatusConfig = (status: IssueStatus) => {
    switch (status) {
      case 'open':
        return {
          label: 'Open',
          bgColor: 'bg-blue-100',
          textColor: 'text-blue-700',
          icon: AlertTriangle,
        };
      case 'in_progress':
        return {
          label: 'In Progress',
          bgColor: 'bg-purple-100',
          textColor: 'text-purple-700',
          icon: Clock,
        };
      case 'solved':
        return {
          label: 'Solved',
          bgColor: 'bg-success-100',
          textColor: 'text-success-700',
          icon: CheckCircle2,
        };
      case 'dropped':
        return {
          label: 'Dropped',
          bgColor: 'bg-gray-100',
          textColor: 'text-gray-500',
          icon: XCircle,
        };
    }
  };

  const getCreatorName = (createdBy: number) => {
    const user = users.find((u) => u.id === createdBy);
    return user?.name || `User #${createdBy}`;
  };

  const filteredIssues = issues.filter((issue) => {
    if (filterStatus !== 'all' && issue.status !== filterStatus) return false;
    if (filterPriority !== 'all' && issue.priority !== filterPriority) return false;
    return true;
  });

  const sortedIssues = [...filteredIssues].sort((a, b) => {
    if (sortBy === 'priority') {
      const priorityOrder: Record<IssuePriority, number> = { high: 0, medium: 1, low: 2 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    } else if (sortBy === 'rank') {
      return b.rank - a.rank;
    } else {
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    }
  });

  const handleDeleteIssue = async (id: number) => {
    const success = await deleteIssue(id);
    if (success) {
      setShowDeleteConfirm(null);
    }
  };

  const handleChangePriority = async (issue: Issue, newPriority: IssuePriority) => {
    await prioritizeIssue(issue.id, newPriority, issue.rank);
  };

  const handleChangeStatus = async (issue: Issue, newStatus: IssueStatus) => {
    if (newStatus === 'solved') {
      setShowSolveModal(issue);
    } else {
      await updateIssue(issue.id, { status: newStatus });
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
        <h3 className="text-lg font-semibold text-danger-800 mb-2">Failed to load issues</h3>
        <p className="text-danger-600 mb-4">{error}</p>
        <button onClick={fetchIssues} className="btn-primary">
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
          <h1 className="text-2xl font-bold text-gray-900">Issues</h1>
          <p className="text-gray-600">Identify, Discuss, Solve (IDS)</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          Add Issue
        </button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Total Issues</p>
          <p className="text-2xl font-bold">{stats.total}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Open</p>
          <p className="text-2xl font-bold text-blue-600">{stats.open}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">In Progress</p>
          <p className="text-2xl font-bold text-purple-600">{stats.inProgress}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Solved</p>
          <p className="text-2xl font-bold text-success-600">{stats.solved}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">High Priority</p>
          <p className="text-2xl font-bold text-danger-600">{stats.highPriority}</p>
        </div>
      </div>

      {/* Filters and Sort */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex flex-wrap gap-2">
          {(['all', 'open', 'in_progress', 'solved', 'dropped'] as const).map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={cn(
                'px-4 py-2 rounded-lg text-sm font-medium transition-colors',
                filterStatus === status
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              )}
            >
              {status === 'all' ? 'All' : getStatusConfig(status as IssueStatus).label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600">Priority:</span>
            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value as IssuePriority | 'all')}
              className="input w-auto"
            >
              <option value="all">All</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'priority' | 'rank' | 'date')}
              className="input w-auto"
            >
              <option value="priority">Priority</option>
              <option value="rank">Rank</option>
              <option value="date">Date</option>
            </select>
          </div>
        </div>
      </div>

      {/* Issues List */}
      <div className="space-y-4">
        {sortedIssues.map((issue) => {
          const priorityConfig = getPriorityConfig(issue.priority);
          const statusConfig = getStatusConfig(issue.status);
          const PriorityIcon = priorityConfig.icon;
          const StatusIcon = statusConfig.icon;

          return (
            <div key={issue.id} className="card hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-semibold text-gray-900">{issue.title}</h3>
                  </div>
                  {issue.description && (
                    <p className="text-sm text-gray-600 mb-3">{issue.description}</p>
                  )}
                  <div className="flex items-center gap-4 text-sm text-gray-500">
                    <span>Created by {getCreatorName(issue.created_by)}</span>
                    <span>-</span>
                    <span>{formatDate(issue.created_at)}</span>
                    {issue.resolution && (
                      <>
                        <span>-</span>
                        <span className="text-success-600">Resolution: {issue.resolution}</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <div className="flex items-center gap-2">
                    {/* Priority Selector */}
                    <select
                      value={issue.priority}
                      onChange={(e) => handleChangePriority(issue, e.target.value as IssuePriority)}
                      className={cn(
                        'text-xs font-medium px-2 py-1 rounded-full border-0 cursor-pointer',
                        priorityConfig.bgColor,
                        priorityConfig.textColor
                      )}
                    >
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>

                    {/* Status Selector */}
                    <select
                      value={issue.status}
                      onChange={(e) => handleChangeStatus(issue, e.target.value as IssueStatus)}
                      className={cn(
                        'text-xs font-medium px-2 py-1 rounded-full border-0 cursor-pointer',
                        statusConfig.bgColor,
                        statusConfig.textColor
                      )}
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="solved">Solved</option>
                      <option value="dropped">Dropped</option>
                    </select>

                    {/* Actions Menu */}
                    <div className="relative">
                      <button
                        onClick={() => setActionMenuOpen(actionMenuOpen === issue.id ? null : issue.id)}
                        className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                      >
                        <MoreHorizontal className="w-5 h-5 text-gray-400" />
                      </button>

                      {actionMenuOpen === issue.id && (
                        <>
                          <div
                            className="fixed inset-0 z-10"
                            onClick={() => setActionMenuOpen(null)}
                          />
                          <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-20">
                            <button
                              onClick={() => {
                                setEditingIssue(issue);
                                setShowCreateModal(true);
                                setActionMenuOpen(null);
                              }}
                              className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                            >
                              <Edit3 className="w-4 h-4" />
                              Edit
                            </button>
                            {issue.status !== 'solved' && (
                              <button
                                onClick={() => {
                                  setShowSolveModal(issue);
                                  setActionMenuOpen(null);
                                }}
                                className="w-full px-4 py-2 text-left text-sm text-success-600 hover:bg-success-50 flex items-center gap-2"
                              >
                                <CheckSquare className="w-4 h-4" />
                                Mark as Solved
                              </button>
                            )}
                            <button
                              onClick={() => {
                                setShowDeleteConfirm(issue.id);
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
                  {issue.rank > 0 && (
                    <span className="text-xs text-gray-400">Rank: {issue.rank}</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* Empty State */}
        {sortedIssues.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <AlertTriangle className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <p className="mb-2">No issues found matching your filters.</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="text-primary-600 hover:text-primary-700 font-medium"
            >
              Create the first issue
            </button>
          </div>
        )}
      </div>

      {/* Create/Edit Issue Modal */}
      {showCreateModal && (
        <IssueModal
          issue={editingIssue}
          users={users}
          currentUserId={currentUser?.id || 0}
          teamId={currentUser?.team_id || 1}
          onClose={() => {
            setShowCreateModal(false);
            setEditingIssue(null);
          }}
          onCreate={createIssue}
          onUpdate={updateIssue}
        />
      )}

      {/* Solve Issue Modal */}
      {showSolveModal && (
        <SolveIssueModal
          issue={showSolveModal}
          onClose={() => setShowSolveModal(null)}
          onSolve={solveIssue}
        />
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Delete Issue</h3>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete this issue? This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowDeleteConfirm(null)} className="btn-secondary">
                Cancel
              </button>
              <button
                onClick={() => handleDeleteIssue(showDeleteConfirm)}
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

// Issue Modal Component
interface IssueModalProps {
  issue: Issue | null;
  users: { id: number; name: string }[];
  currentUserId: number;
  teamId: number;
  onClose: () => void;
  onCreate: (data: {
    title: string;
    description?: string;
    team_id: number;
    created_by: number;
    priority?: IssuePriority;
  }) => Promise<Issue | null>;
  onUpdate: (
    id: number,
    data: {
      title?: string;
      description?: string;
      priority?: IssuePriority;
    }
  ) => Promise<Issue | null>;
}

function IssueModal({
  issue,
  currentUserId,
  teamId,
  onClose,
  onCreate,
  onUpdate,
}: IssueModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    title: issue?.title || '',
    description: issue?.description || '',
    priority: issue?.priority || ('medium' as IssuePriority),
  });
  const [errors, setErrors] = useState<{ title?: string }>({});

  const validateForm = () => {
    const newErrors: { title?: string } = {};
    if (!formData.title.trim()) {
      newErrors.title = 'Title is required';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      if (issue) {
        await onUpdate(issue.id, {
          title: formData.title,
          description: formData.description || undefined,
          priority: formData.priority,
        });
      } else {
        await onCreate({
          title: formData.title,
          description: formData.description || undefined,
          team_id: teamId,
          created_by: currentUserId,
          priority: formData.priority,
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
            {issue ? 'Edit Issue' : 'Create Issue'}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className={cn('input w-full', errors.title && 'border-danger-500')}
              placeholder="Describe the issue..."
            />
            {errors.title && <p className="mt-1 text-sm text-danger-600">{errors.title}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="input w-full h-24"
              placeholder="Provide more details about the issue..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Priority</label>
            <select
              value={formData.priority}
              onChange={(e) => setFormData({ ...formData, priority: e.target.value as IssuePriority })}
              className="input w-full"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          <div className="flex gap-3 justify-end pt-4">
            <button type="button" onClick={onClose} className="btn-secondary" disabled={isSubmitting}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Saving...
                </>
              ) : issue ? (
                'Update Issue'
              ) : (
                'Create Issue'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Solve Issue Modal
interface SolveIssueModalProps {
  issue: Issue;
  onClose: () => void;
  onSolve: (id: number, resolution: string) => Promise<Issue | null>;
}

function SolveIssueModal({ issue, onClose, onSolve }: SolveIssueModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resolution, setResolution] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolution.trim()) {
      setError('Resolution is required');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSolve(issue.id, resolution);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold text-gray-900">Solve Issue</h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-gray-50 p-4 rounded-lg">
            <p className="text-sm text-gray-500 mb-1">Issue</p>
            <p className="font-medium text-gray-900">{issue.title}</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Resolution <span className="text-danger-500">*</span>
            </label>
            <textarea
              value={resolution}
              onChange={(e) => {
                setResolution(e.target.value);
                setError(null);
              }}
              className={cn('input w-full h-32', error && 'border-danger-500')}
              placeholder="Describe how this issue was resolved..."
            />
            {error && <p className="mt-1 text-sm text-danger-600">{error}</p>}
          </div>

          <div className="flex gap-3 justify-end pt-4">
            <button type="button" onClick={onClose} className="btn-secondary" disabled={isSubmitting}>
              Cancel
            </button>
            <button
              type="submit"
              className="bg-success-600 hover:bg-success-700 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Mark as Solved
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
