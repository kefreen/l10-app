'use client';

import { useState, useEffect } from 'react';
import {
  Plus,
  Target,
  CheckCircle2,
  Clock,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Trash2,
  Edit2,
  X,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { useRocks } from '@/hooks/useRocks';
import { useUsers } from '@/hooks/useUsers';
import type { Rock, RockStatus } from '@/types';

interface RockFormData {
  title: string;
  description: string;
  quarter: string;
  due_date: string;
  owner_id: number;
  status: RockStatus;
  completion_percentage: number;
}

const initialFormData: RockFormData = {
  title: '',
  description: '',
  quarter: '',
  due_date: '',
  owner_id: 0,
  status: 'on_track',
  completion_percentage: 0,
};

export default function RocksPage() {
  const { rocks, isLoading, error, createRock, updateRock, updateRockStatus, deleteRock, getStats, fetchRocks } = useRocks();
  const { users, currentUser, isLoading: usersLoading } = useUsers();

  const [expandedRock, setExpandedRock] = useState<number | null>(null);
  const [filterStatus, setFilterStatus] = useState<RockStatus | 'all'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRock, setEditingRock] = useState<Rock | null>(null);
  const [formData, setFormData] = useState<RockFormData>(initialFormData);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  // Generate current quarter
  const getCurrentQuarter = () => {
    const now = new Date();
    const quarter = Math.ceil((now.getMonth() + 1) / 3);
    return `Q${quarter} ${now.getFullYear()}`;
  };

  // Get quarter end date
  const getQuarterEndDate = (quarter: string) => {
    const [q, year] = quarter.split(' ');
    const quarterNum = parseInt(q.replace('Q', ''));
    const endMonth = quarterNum * 3;
    const lastDay = new Date(parseInt(year), endMonth, 0).getDate();
    return `${year}-${String(endMonth).padStart(2, '0')}-${lastDay}`;
  };

  useEffect(() => {
    if (isModalOpen && !editingRock) {
      const quarter = getCurrentQuarter();
      setFormData({
        ...initialFormData,
        quarter,
        due_date: getQuarterEndDate(quarter),
        owner_id: currentUser?.id || 0,
      });
    }
  }, [isModalOpen, editingRock, currentUser]);

  const getStatusConfig = (status: RockStatus) => {
    switch (status) {
      case 'on_track':
        return {
          label: 'On Track',
          bgColor: 'bg-success-100',
          textColor: 'text-success-700',
          icon: CheckCircle2,
        };
      case 'off_track':
        return {
          label: 'Off Track',
          bgColor: 'bg-danger-100',
          textColor: 'text-danger-700',
          icon: AlertCircle,
        };
      case 'at_risk':
        return {
          label: 'At Risk',
          bgColor: 'bg-warning-100',
          textColor: 'text-warning-700',
          icon: Clock,
        };
      case 'completed':
        return {
          label: 'Completed',
          bgColor: 'bg-gray-100',
          textColor: 'text-gray-700',
          icon: CheckCircle2,
        };
      case 'dropped':
        return {
          label: 'Dropped',
          bgColor: 'bg-gray-100',
          textColor: 'text-gray-500',
          icon: X,
        };
    }
  };

  const getOwnerName = (ownerId: number) => {
    const user = users.find((u) => u.id === ownerId);
    return user?.name || 'Unknown';
  };

  const filteredRocks = filterStatus === 'all'
    ? rocks
    : rocks.filter((r) => r.status === filterStatus);

  const stats = getStats();

  const handleOpenModal = (rock?: Rock) => {
    if (rock) {
      setEditingRock(rock);
      setFormData({
        title: rock.title,
        description: rock.description || '',
        quarter: rock.quarter,
        due_date: rock.due_date,
        owner_id: rock.owner_id,
        status: rock.status,
        completion_percentage: rock.completion_percentage,
      });
    } else {
      setEditingRock(null);
      const quarter = getCurrentQuarter();
      setFormData({
        ...initialFormData,
        quarter,
        due_date: getQuarterEndDate(quarter),
        owner_id: currentUser?.id || 0,
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingRock(null);
    setFormData(initialFormData);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    setIsSubmitting(true);
    try {
      if (editingRock) {
        await updateRock(editingRock.id, {
          title: formData.title,
          description: formData.description || undefined,
          quarter: formData.quarter,
          due_date: formData.due_date,
          status: formData.status,
          completion_percentage: formData.completion_percentage,
        });
      } else {
        await createRock({
          title: formData.title,
          description: formData.description || undefined,
          quarter: formData.quarter,
          due_date: formData.due_date,
          owner_id: formData.owner_id,
          team_id: currentUser.team_id,
          status: formData.status,
          completion_percentage: formData.completion_percentage,
        });
      }
      handleCloseModal();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStatusChange = async (rockId: number, newStatus: RockStatus) => {
    const completionPercentage = newStatus === 'completed' ? 100 : undefined;
    await updateRockStatus(rockId, newStatus, completionPercentage);
  };

  const handleProgressChange = async (rockId: number, progress: number) => {
    await updateRock(rockId, { completion_percentage: progress });
  };

  const handleDelete = async (rockId: number) => {
    await deleteRock(rockId);
    setDeleteConfirmId(null);
  };

  if (isLoading || usersLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-center">
        <AlertTriangle className="w-12 h-12 text-danger-500 mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Failed to load rocks</h2>
        <p className="text-gray-600 mb-4">{error}</p>
        <button onClick={fetchRocks} className="btn-primary">
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Rocks</h1>
          <p className="text-gray-600">Track quarterly objectives and goals</p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          Add Rock
        </button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Total Rocks</p>
          <p className="text-2xl font-bold">{stats.total}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">On Track</p>
          <p className="text-2xl font-bold text-success-600">{stats.onTrack}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">At Risk</p>
          <p className="text-2xl font-bold text-warning-600">{stats.atRisk}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Off Track</p>
          <p className="text-2xl font-bold text-danger-600">{stats.offTrack}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Completed</p>
          <p className="text-2xl font-bold text-gray-600">{stats.completed}</p>
        </div>
      </div>

      {/* Filter */}
      <div className="mb-6">
        <div className="flex flex-wrap gap-2">
          {(['all', 'on_track', 'at_risk', 'off_track', 'completed', 'dropped'] as const).map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filterStatus === status
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {status === 'all' ? 'All' : getStatusConfig(status as RockStatus).label}
            </button>
          ))}
        </div>
      </div>

      {/* Rocks List */}
      {filteredRocks.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          <Target className="w-12 h-12 mx-auto mb-4 opacity-50" />
          <p className="text-lg font-medium">No rocks found</p>
          <p className="text-sm">
            {filterStatus === 'all'
              ? 'Create your first rock to get started'
              : `No rocks with status "${getStatusConfig(filterStatus as RockStatus).label}"`}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRocks.map((rock) => {
            const statusConfig = getStatusConfig(rock.status);
            const StatusIcon = statusConfig.icon;

            return (
              <div key={rock.id} className="card">
                <div
                  className="flex items-center justify-between cursor-pointer"
                  onClick={() => setExpandedRock(expandedRock === rock.id ? null : rock.id)}
                >
                  <div className="flex items-center gap-4">
                    <Target className="w-6 h-6 text-primary-600" />
                    <div>
                      <h3 className="font-semibold">{rock.title}</h3>
                      <p className="text-sm text-gray-500">
                        {getOwnerName(rock.owner_id)} - {rock.quarter}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${statusConfig.bgColor} ${statusConfig.textColor}`}
                      >
                        <StatusIcon className="w-3 h-3" />
                        {statusConfig.label}
                      </div>
                      <p className="text-sm text-gray-500 mt-1">Due: {rock.due_date}</p>
                    </div>
                    {expandedRock === rock.id ? (
                      <ChevronUp className="w-5 h-5 text-gray-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-400" />
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600">Progress</span>
                    <span className="font-medium">{rock.completion_percentage}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full transition-all ${
                        rock.status === 'completed'
                          ? 'bg-gray-500'
                          : rock.status === 'on_track'
                          ? 'bg-success-500'
                          : rock.status === 'at_risk'
                          ? 'bg-warning-500'
                          : 'bg-danger-500'
                      }`}
                      style={{ width: `${rock.completion_percentage}%` }}
                    />
                  </div>
                </div>

                {/* Expanded Section */}
                {expandedRock === rock.id && (
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    {rock.description && (
                      <div className="mb-4">
                        <h4 className="text-sm font-medium text-gray-600 mb-1">Description</h4>
                        <p className="text-gray-900">{rock.description}</p>
                      </div>
                    )}

                    {/* Status Update */}
                    <div className="mb-4">
                      <h4 className="text-sm font-medium text-gray-600 mb-2">Update Status</h4>
                      <div className="flex flex-wrap gap-2">
                        {(['on_track', 'at_risk', 'off_track', 'completed', 'dropped'] as RockStatus[]).map(
                          (status) => {
                            const config = getStatusConfig(status);
                            return (
                              <button
                                key={status}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleStatusChange(rock.id, status);
                                }}
                                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                                  rock.status === status
                                    ? `${config.bgColor} ${config.textColor} ring-2 ring-offset-1 ring-current`
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                              >
                                {config.label}
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>

                    {/* Progress Slider */}
                    <div className="mb-4">
                      <h4 className="text-sm font-medium text-gray-600 mb-2">
                        Update Progress: {rock.completion_percentage}%
                      </h4>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="5"
                        value={rock.completion_percentage}
                        onChange={(e) => handleProgressChange(rock.id, parseInt(e.target.value))}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                      />
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenModal(rock);
                        }}
                        className="btn-ghost text-sm flex items-center gap-1"
                      >
                        <Edit2 className="w-4 h-4" />
                        Edit
                      </button>
                      {deleteConfirmId === rock.id ? (
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-danger-600">Delete?</span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(rock.id);
                            }}
                            className="text-sm text-danger-600 hover:text-danger-700 font-medium"
                          >
                            Yes
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteConfirmId(null);
                            }}
                            className="text-sm text-gray-600 hover:text-gray-700"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteConfirmId(rock.id);
                          }}
                          className="btn-ghost text-sm flex items-center gap-1 text-danger-600 hover:text-danger-700"
                        >
                          <Trash2 className="w-4 h-4" />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold">
                  {editingRock ? 'Edit Rock' : 'Add New Rock'}
                </h2>
                <button
                  onClick={handleCloseModal}
                  className="p-2 hover:bg-gray-100 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="input"
                    placeholder="e.g., Launch new product line"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Description
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="input min-h-[100px]"
                    placeholder="Describe the rock and its success criteria..."
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Quarter *
                    </label>
                    <select
                      required
                      value={formData.quarter}
                      onChange={(e) => {
                        const quarter = e.target.value;
                        setFormData({
                          ...formData,
                          quarter,
                          due_date: getQuarterEndDate(quarter),
                        });
                      }}
                      className="input"
                    >
                      {[0, 1, 2, 3].map((offset) => {
                        const date = new Date();
                        date.setMonth(date.getMonth() + offset * 3);
                        const q = Math.ceil((date.getMonth() + 1) / 3);
                        const year = date.getFullYear();
                        const quarter = `Q${q} ${year}`;
                        return (
                          <option key={quarter} value={quarter}>
                            {quarter}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Due Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.due_date}
                      onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                      className="input"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Owner *
                  </label>
                  <select
                    required
                    value={formData.owner_id}
                    onChange={(e) => setFormData({ ...formData, owner_id: parseInt(e.target.value) })}
                    className="input"
                  >
                    <option value="">Select owner</option>
                    {users.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Status
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value as RockStatus })}
                      className="input"
                    >
                      <option value="on_track">On Track</option>
                      <option value="at_risk">At Risk</option>
                      <option value="off_track">Off Track</option>
                      <option value="completed">Completed</option>
                      <option value="dropped">Dropped</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Progress: {formData.completion_percentage}%
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={formData.completion_percentage}
                      onChange={(e) =>
                        setFormData({ ...formData, completion_percentage: parseInt(e.target.value) })
                      }
                      className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer mt-3"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="btn-ghost"
                    disabled={isSubmitting}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary" disabled={isSubmitting}>
                    {isSubmitting ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : editingRock ? (
                      'Save Changes'
                    ) : (
                      'Create Rock'
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
