'use client';

import { useState } from 'react';
import {
  Plus,
  TrendingUp,
  TrendingDown,
  Minus,
  ChevronDown,
  ChevronUp,
  Loader2,
  AlertCircle,
  Edit3,
  Trash2,
  MoreHorizontal,
  X,
  BarChart3,
} from 'lucide-react';
import { toast } from 'sonner';
import { useScorecards } from '@/hooks/useScorecards';
import { useUsers } from '@/hooks/useUsers';
import { cn, formatDate } from '@/lib/utils';
import type { Scorecard, ScorecardFrequency } from '@/types';

export default function ScorecardsPage() {
  const { currentUser, users } = useUsers();
  const {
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
  } = useScorecards();

  const [expandedCard, setExpandedCard] = useState<number | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingScorecard, setEditingScorecard] = useState<Scorecard | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);
  const [showAddEntryModal, setShowAddEntryModal] = useState<number | null>(null);
  const [actionMenuOpen, setActionMenuOpen] = useState<number | null>(null);

  const stats = getStats();

  const getTrendIcon = (trend: 'up' | 'down' | 'stable') => {
    switch (trend) {
      case 'up':
        return <TrendingUp className="w-4 h-4 text-success-600" />;
      case 'down':
        return <TrendingDown className="w-4 h-4 text-danger-600" />;
      default:
        return <Minus className="w-4 h-4 text-gray-400" />;
    }
  };

  const formatValue = (value: number, unit: string) => {
    if (unit === '$') {
      return `$${value.toLocaleString()}`;
    }
    if (unit === '%') {
      return `${value}%`;
    }
    return `${value}${unit ? ` ${unit}` : ''}`;
  };

  const handleDeleteScorecard = async (id: number) => {
    const success = await deleteScorecard(id);
    if (success) {
      setShowDeleteConfirm(null);
    }
  };

  const getOwnerName = (ownerId: number) => {
    const owner = users.find((u) => u.id === ownerId);
    return owner?.name || `User #${ownerId}`;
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
        <h3 className="text-lg font-semibold text-danger-800 mb-2">Failed to load scorecards</h3>
        <p className="text-danger-600 mb-4">{error}</p>
        <button onClick={fetchScorecards} className="btn-primary">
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
          <h1 className="text-2xl font-bold text-gray-900">Scorecards</h1>
          <p className="text-gray-600">Track your team&apos;s weekly metrics</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          Add Scorecard
        </button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Total Scorecards</p>
          <p className="text-2xl font-bold">{stats.total}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">On Track</p>
          <p className="text-2xl font-bold text-success-600">{stats.onTrack}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Off Track</p>
          <p className="text-2xl font-bold text-danger-600">{stats.offTrack}</p>
        </div>
      </div>

      {/* Scorecards List */}
      <div className="space-y-4">
        {scorecards.map((scorecard) => {
          const trend = getTrend(scorecard);
          const onTrack = isOnTrack(scorecard);
          const latestEntry = scorecard.entries?.[0];
          const currentValue = latestEntry?.value ?? 0;

          return (
            <div key={scorecard.id} className="card">
              <div className="flex items-center justify-between">
                <div
                  className="flex items-center gap-4 flex-1 cursor-pointer"
                  onClick={() =>
                    setExpandedCard(expandedCard === scorecard.id ? null : scorecard.id)
                  }
                >
                  <div
                    className={cn(
                      'w-3 h-3 rounded-full',
                      onTrack ? 'bg-success-500' : 'bg-danger-500'
                    )}
                  />
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900">{scorecard.name}</h3>
                    <p className="text-sm text-gray-500">{getOwnerName(scorecard.owner_id)}</p>
                  </div>
                  <div className="text-right mr-4">
                    <p className="font-semibold text-lg">
                      {formatValue(currentValue, scorecard.unit)}
                    </p>
                    <p className="text-sm text-gray-500">
                      Target: {formatValue(scorecard.target, scorecard.unit)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {getTrendIcon(trend)}
                    {expandedCard === scorecard.id ? (
                      <ChevronUp className="w-5 h-5 text-gray-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-400" />
                    )}
                  </div>
                </div>

                {/* Actions Menu */}
                <div className="relative ml-4">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setActionMenuOpen(actionMenuOpen === scorecard.id ? null : scorecard.id);
                    }}
                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    <MoreHorizontal className="w-5 h-5 text-gray-400" />
                  </button>

                  {actionMenuOpen === scorecard.id && (
                    <>
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setActionMenuOpen(null)}
                      />
                      <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-20">
                        <button
                          onClick={() => {
                            setShowAddEntryModal(scorecard.id);
                            setActionMenuOpen(null);
                          }}
                          className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                        >
                          <BarChart3 className="w-4 h-4" />
                          Add Entry
                        </button>
                        <button
                          onClick={() => {
                            setEditingScorecard(scorecard);
                            setShowCreateModal(true);
                            setActionMenuOpen(null);
                          }}
                          className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                        >
                          <Edit3 className="w-4 h-4" />
                          Edit
                        </button>
                        <button
                          onClick={() => {
                            setShowDeleteConfirm(scorecard.id);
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

              {/* Expanded History */}
              {expandedCard === scorecard.id && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-medium text-gray-600">Recent History</h4>
                    <button
                      onClick={() => setShowAddEntryModal(scorecard.id)}
                      className="btn-sm btn-secondary flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      Add Entry
                    </button>
                  </div>
                  {scorecard.entries && scorecard.entries.length > 0 ? (
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                      {scorecard.entries.slice(0, 12).map((entry) => (
                        <div
                          key={entry.id}
                          className={cn(
                            'p-3 rounded-lg',
                            entry.is_on_track ? 'bg-success-50' : 'bg-danger-50'
                          )}
                        >
                          <p className="text-xs text-gray-500">
                            {formatDate(entry.week_date)}
                          </p>
                          <p
                            className={cn(
                              'font-semibold',
                              entry.is_on_track ? 'text-success-700' : 'text-danger-700'
                            )}
                          >
                            {formatValue(entry.value, scorecard.unit)}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-6 text-gray-500">
                      <BarChart3 className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                      <p>No entries yet</p>
                      <button
                        onClick={() => setShowAddEntryModal(scorecard.id)}
                        className="text-primary-600 hover:text-primary-700 text-sm mt-1"
                      >
                        Add your first entry
                      </button>
                    </div>
                  )}

                  {/* Scorecard Details */}
                  <div className="mt-4 pt-4 border-t border-gray-100 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div>
                      <span className="text-gray-500">Frequency:</span>
                      <span className="ml-2 capitalize">{scorecard.frequency}</span>
                    </div>
                    <div>
                      <span className="text-gray-500">Goal:</span>
                      <span className="ml-2">
                        {scorecard.is_higher_better ? 'Higher is better' : 'Lower is better'}
                      </span>
                    </div>
                    {scorecard.description && (
                      <div className="col-span-2">
                        <span className="text-gray-500">Description:</span>
                        <span className="ml-2">{scorecard.description}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* Empty State */}
        {scorecards.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <BarChart3 className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <p className="mb-2">No scorecards yet</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="text-primary-600 hover:text-primary-700 font-medium"
            >
              Create your first scorecard
            </button>
          </div>
        )}
      </div>

      {/* Create/Edit Scorecard Modal */}
      {showCreateModal && (
        <ScorecardModal
          scorecard={editingScorecard}
          users={users}
          currentUserId={currentUser?.id || 0}
          teamId={currentUser?.team_id || 1}
          onClose={() => {
            setShowCreateModal(false);
            setEditingScorecard(null);
          }}
          onCreate={createScorecard}
          onUpdate={updateScorecard}
        />
      )}

      {/* Add Entry Modal */}
      {showAddEntryModal !== null && (
        <AddEntryModal
          scorecardId={showAddEntryModal}
          onClose={() => setShowAddEntryModal(null)}
          onAdd={addEntry}
        />
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Delete Scorecard</h3>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete this scorecard? All historical data will be lost.
            </p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowDeleteConfirm(null)} className="btn-secondary">
                Cancel
              </button>
              <button
                onClick={() => handleDeleteScorecard(showDeleteConfirm)}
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

// Scorecard Modal Component
interface ScorecardModalProps {
  scorecard: Scorecard | null;
  users: { id: number; name: string }[];
  currentUserId: number;
  teamId: number;
  onClose: () => void;
  onCreate: (data: {
    name: string;
    description?: string;
    target: number;
    unit: string;
    frequency: ScorecardFrequency;
    is_higher_better: boolean;
    team_id: number;
    owner_id: number;
  }) => Promise<Scorecard | null>;
  onUpdate: (
    id: number,
    data: {
      name?: string;
      description?: string;
      target?: number;
      unit?: string;
      frequency?: ScorecardFrequency;
      is_higher_better?: boolean;
    }
  ) => Promise<Scorecard | null>;
}

function ScorecardModal({
  scorecard,
  users,
  currentUserId,
  teamId,
  onClose,
  onCreate,
  onUpdate,
}: ScorecardModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: scorecard?.name || '',
    description: scorecard?.description || '',
    target: scorecard?.target || 0,
    unit: scorecard?.unit || '',
    frequency: scorecard?.frequency || ('weekly' as ScorecardFrequency),
    is_higher_better: scorecard?.is_higher_better ?? true,
    owner_id: scorecard?.owner_id || currentUserId,
  });
  const [errors, setErrors] = useState<{ name?: string; target?: string }>({});

  const validateForm = () => {
    const newErrors: { name?: string; target?: string } = {};
    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    }
    if (formData.target <= 0) {
      newErrors.target = 'Target must be greater than 0';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      if (scorecard) {
        await onUpdate(scorecard.id, {
          name: formData.name,
          description: formData.description || undefined,
          target: formData.target,
          unit: formData.unit,
          frequency: formData.frequency,
          is_higher_better: formData.is_higher_better,
        });
      } else {
        await onCreate({
          name: formData.name,
          description: formData.description || undefined,
          target: formData.target,
          unit: formData.unit,
          frequency: formData.frequency,
          is_higher_better: formData.is_higher_better,
          team_id: teamId,
          owner_id: formData.owner_id,
        });
      }
      onClose();
    } catch {
      toast.error('Failed to save scorecard');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold text-gray-900">
            {scorecard ? 'Edit Scorecard' : 'Create Scorecard'}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className={cn('input w-full', errors.name && 'border-danger-500')}
              placeholder="e.g., Weekly Revenue"
            />
            {errors.name && <p className="mt-1 text-sm text-danger-600">{errors.name}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="input w-full h-20"
              placeholder="Optional description..."
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Target</label>
              <input
                type="number"
                value={formData.target}
                onChange={(e) => setFormData({ ...formData, target: parseFloat(e.target.value) || 0 })}
                className={cn('input w-full', errors.target && 'border-danger-500')}
                step="0.01"
              />
              {errors.target && <p className="mt-1 text-sm text-danger-600">{errors.target}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Unit</label>
              <input
                type="text"
                value={formData.unit}
                onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                className="input w-full"
                placeholder="e.g., $, %, calls"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Frequency</label>
              <select
                value={formData.frequency}
                onChange={(e) =>
                  setFormData({ ...formData, frequency: e.target.value as ScorecardFrequency })
                }
                className="input w-full"
              >
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
              </select>
            </div>
            {!scorecard && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Owner</label>
                <select
                  value={formData.owner_id}
                  onChange={(e) => setFormData({ ...formData, owner_id: parseInt(e.target.value) })}
                  className="input w-full"
                >
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formData.is_higher_better}
                onChange={(e) => setFormData({ ...formData, is_higher_better: e.target.checked })}
                className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              />
              <span className="text-sm text-gray-700">Higher values are better</span>
            </label>
            <p className="text-xs text-gray-500 mt-1">
              Check this for metrics like revenue. Uncheck for metrics like expenses.
            </p>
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
              ) : scorecard ? (
                'Update Scorecard'
              ) : (
                'Create Scorecard'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Add Entry Modal
interface AddEntryModalProps {
  scorecardId: number;
  onClose: () => void;
  onAdd: (
    scorecardId: number,
    data: { week_date: string; value: number; notes?: string }
  ) => Promise<unknown>;
}

function AddEntryModal({ scorecardId, onClose, onAdd }: AddEntryModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [value, setValue] = useState<number>(0);
  const [weekDate, setWeekDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<{ value?: string; weekDate?: string }>({});

  const validateForm = () => {
    const newErrors: { value?: string; weekDate?: string } = {};
    if (!weekDate) {
      newErrors.weekDate = 'Date is required';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      await onAdd(scorecardId, {
        week_date: weekDate,
        value,
        notes: notes || undefined,
      });
      onClose();
    } catch {
      // Error handled in hook
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold text-gray-900">Add Entry</h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Week Date</label>
            <input
              type="date"
              value={weekDate}
              onChange={(e) => setWeekDate(e.target.value)}
              className={cn('input w-full', errors.weekDate && 'border-danger-500')}
            />
            {errors.weekDate && <p className="mt-1 text-sm text-danger-600">{errors.weekDate}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Value</label>
            <input
              type="number"
              value={value}
              onChange={(e) => setValue(parseFloat(e.target.value) || 0)}
              className={cn('input w-full', errors.value && 'border-danger-500')}
              step="0.01"
            />
            {errors.value && <p className="mt-1 text-sm text-danger-600">{errors.value}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes (optional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input w-full h-20"
              placeholder="Any notes about this entry..."
            />
          </div>

          <div className="flex gap-3 justify-end pt-4">
            <button type="button" onClick={onClose} className="btn-secondary" disabled={isSubmitting}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Adding...
                </>
              ) : (
                'Add Entry'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
