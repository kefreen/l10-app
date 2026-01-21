'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Play,
  Calendar,
  Clock,
  Users,
  Loader2,
  AlertCircle,
  X,
  Trash2,
  Edit3,
  MoreHorizontal,
  Star,
  ChevronRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMeetings } from '@/hooks/useMeetings';
import { useUsers } from '@/hooks/useUsers';
import { cn, formatDateTime, getStatusColor, getSectionName } from '@/lib/utils';
import type { Meeting, MeetingStatus } from '@/types';

type FilterType = 'all' | MeetingStatus;

export default function MeetingsPage() {
  const router = useRouter();
  const { currentUser } = useUsers();
  const {
    meetings,
    isLoading,
    error,
    createMeeting,
    updateMeeting,
    deleteMeeting,
    startMeeting,
    fetchMeetings,
    getStats,
  } = useMeetings();

  const [filter, setFilter] = useState<FilterType>('all');
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);
  const [editingMeeting, setEditingMeeting] = useState<Meeting | null>(null);
  const [actionMenuOpen, setActionMenuOpen] = useState<number | null>(null);

  const stats = getStats();

  const filteredMeetings = useMemo(() => {
    return meetings.filter((m) => {
      if (filter === 'all') return true;
      return m.status === filter;
    });
  }, [meetings, filter]);

  const handleStartMeeting = async (meetingId: number) => {
    const started = await startMeeting(meetingId);
    if (started) {
      router.push(`/meetings/${meetingId}/run`);
    }
  };

  const handleDeleteMeeting = async (id: number) => {
    const success = await deleteMeeting(id);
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
        <h3 className="text-lg font-semibold text-danger-800 mb-2">Failed to load meetings</h3>
        <p className="text-danger-600 mb-4">{error}</p>
        <button onClick={fetchMeetings} className="btn-primary">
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
          <h1 className="text-2xl font-bold text-gray-900">L10 Meetings</h1>
          <p className="text-gray-600">Manage your weekly Level 10 meetings</p>
        </div>
        <button
          onClick={() => setShowScheduleModal(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Schedule Meeting
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        <div className="card text-center">
          <p className="text-3xl font-bold text-gray-900">{stats.total}</p>
          <p className="text-sm text-gray-500">Total</p>
        </div>
        <div className="card text-center">
          <p className="text-3xl font-bold text-gray-600">{stats.scheduled}</p>
          <p className="text-sm text-gray-500">Scheduled</p>
        </div>
        <div className="card text-center">
          <p className="text-3xl font-bold text-primary-600">{stats.inProgress}</p>
          <p className="text-sm text-gray-500">In Progress</p>
        </div>
        <div className="card text-center">
          <p className="text-3xl font-bold text-success-600">{stats.completed}</p>
          <p className="text-sm text-gray-500">Completed</p>
        </div>
        <div className="card text-center">
          <p className="text-3xl font-bold text-warning-600">
            {stats.avgRating ? stats.avgRating.toFixed(1) : '-'}
          </p>
          <p className="text-sm text-gray-500">Avg Rating</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-2 mb-6">
        {(['all', 'scheduled', 'in_progress', 'completed', 'cancelled'] as FilterType[]).map(
          (f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                'px-4 py-2 rounded-lg text-sm font-medium transition-colors',
                filter === f
                  ? 'bg-primary-100 text-primary-700'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              )}
            >
              {f === 'all'
                ? 'All'
                : f === 'in_progress'
                ? 'In Progress'
                : f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          )
        )}
      </div>

      {/* Meetings List */}
      <div className="space-y-4">
        {filteredMeetings.map((meeting) => (
          <div key={meeting.id} className="card relative">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div
                  className={cn(
                    'w-12 h-12 rounded-lg flex items-center justify-center',
                    meeting.status === 'scheduled'
                      ? 'bg-gray-100 text-gray-600'
                      : meeting.status === 'in_progress'
                      ? 'bg-warning-50 text-warning-600'
                      : meeting.status === 'completed'
                      ? 'bg-success-50 text-success-600'
                      : 'bg-danger-50 text-danger-600'
                  )}
                >
                  <Calendar className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">L10 Meeting</h3>
                  <div className="flex items-center gap-4 text-sm text-gray-500">
                    <span className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      {formatDateTime(meeting.scheduled_at)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="w-4 h-4" />
                      Team #{meeting.team_id}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4">
                {meeting.rating_avg !== null && (
                  <div className="text-center">
                    <div className="flex items-center gap-1">
                      <Star className="w-5 h-5 text-warning-500 fill-warning-500" />
                      <span className="text-xl font-bold text-gray-900">
                        {meeting.rating_avg.toFixed(1)}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500">Rating</p>
                  </div>
                )}

                <span
                  className={cn(
                    'px-3 py-1 rounded-full text-xs font-medium',
                    getStatusColor(meeting.status)
                  )}
                >
                  {meeting.status === 'in_progress'
                    ? 'In Progress'
                    : meeting.status.charAt(0).toUpperCase() + meeting.status.slice(1)}
                </span>

                {/* Action Buttons */}
                {meeting.status === 'scheduled' && (
                  <button
                    onClick={() => handleStartMeeting(meeting.id)}
                    className="btn-primary flex items-center gap-2"
                  >
                    <Play className="w-4 h-4" />
                    Start
                  </button>
                )}

                {meeting.status === 'in_progress' && (
                  <Link
                    href={`/meetings/${meeting.id}/run`}
                    className="btn-primary flex items-center gap-2"
                  >
                    <ChevronRight className="w-4 h-4" />
                    Continue
                  </Link>
                )}

                {meeting.status === 'completed' && (
                  <Link href={`/meetings/${meeting.id}`} className="btn-secondary">
                    View Summary
                  </Link>
                )}

                {/* More Options Menu */}
                <div className="relative">
                  <button
                    onClick={() =>
                      setActionMenuOpen(actionMenuOpen === meeting.id ? null : meeting.id)
                    }
                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                    aria-label="More options"
                  >
                    <MoreHorizontal className="w-5 h-5 text-gray-400" />
                  </button>

                  {actionMenuOpen === meeting.id && (
                    <>
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setActionMenuOpen(null)}
                      />
                      <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-20">
                        {meeting.status === 'scheduled' && (
                          <button
                            onClick={() => {
                              setEditingMeeting(meeting);
                              setShowScheduleModal(true);
                              setActionMenuOpen(null);
                            }}
                            className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                          >
                            <Edit3 className="w-4 h-4" />
                            Reschedule
                          </button>
                        )}
                        {meeting.status !== 'in_progress' && (
                          <button
                            onClick={() => {
                              setShowDeleteConfirm(meeting.id);
                              setActionMenuOpen(null);
                            }}
                            className="w-full px-4 py-2 text-left text-sm text-danger-600 hover:bg-danger-50 flex items-center gap-2"
                          >
                            <Trash2 className="w-4 h-4" />
                            Delete
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Current Section Info (for in-progress meetings) */}
            {meeting.current_section && (
              <div className="mt-4 pt-4 border-t border-gray-100">
                <p className="text-sm text-gray-600">
                  Currently in:{' '}
                  <strong className="text-primary-600">
                    {getSectionName(meeting.current_section)}
                  </strong>
                </p>
              </div>
            )}
          </div>
        ))}

        {/* Empty State */}
        {filteredMeetings.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <Calendar className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <p className="mb-2">No meetings found</p>
            <button
              onClick={() => setShowScheduleModal(true)}
              className="text-primary-600 hover:text-primary-700 font-medium"
            >
              Schedule your first meeting
            </button>
          </div>
        )}
      </div>

      {/* Schedule/Edit Meeting Modal */}
      {showScheduleModal && (
        <ScheduleMeetingModal
          meeting={editingMeeting}
          teamId={currentUser?.team_id || 1}
          onClose={() => {
            setShowScheduleModal(false);
            setEditingMeeting(null);
          }}
          onCreate={createMeeting}
          onUpdate={updateMeeting}
        />
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Delete Meeting</h3>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete this meeting? This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDeleteConfirm(null)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteMeeting(showDeleteConfirm)}
                className="bg-danger-600 hover:bg-danger-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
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

// Schedule Meeting Modal Component
interface ScheduleMeetingModalProps {
  meeting: Meeting | null;
  teamId: number;
  onClose: () => void;
  onCreate: (data: { team_id: number; scheduled_at: string }) => Promise<Meeting | null>;
  onUpdate: (id: number, data: { scheduled_at?: string }) => Promise<Meeting | null>;
}

function ScheduleMeetingModal({
  meeting,
  teamId,
  onClose,
  onCreate,
  onUpdate,
}: ScheduleMeetingModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [scheduledDate, setScheduledDate] = useState(() => {
    if (meeting?.scheduled_at) {
      const date = new Date(meeting.scheduled_at);
      return date.toISOString().slice(0, 16);
    }
    // Default to next Monday at 9:00 AM
    const now = new Date();
    const dayOfWeek = now.getDay();
    const daysUntilMonday = dayOfWeek === 0 ? 1 : dayOfWeek === 1 ? 7 : 8 - dayOfWeek;
    const nextMonday = new Date(now);
    nextMonday.setDate(now.getDate() + daysUntilMonday);
    nextMonday.setHours(9, 0, 0, 0);
    return nextMonday.toISOString().slice(0, 16);
  });
  const [errors, setErrors] = useState<{ scheduledDate?: string }>({});

  const validateForm = () => {
    const newErrors: { scheduledDate?: string } = {};

    if (!scheduledDate) {
      newErrors.scheduledDate = 'Please select a date and time';
    } else {
      const selectedDate = new Date(scheduledDate);
      if (selectedDate < new Date()) {
        newErrors.scheduledDate = 'Meeting cannot be scheduled in the past';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      const scheduledAt = new Date(scheduledDate).toISOString();

      if (meeting) {
        const result = await onUpdate(meeting.id, { scheduled_at: scheduledAt });
        if (result) {
          onClose();
        }
      } else {
        const result = await onCreate({
          team_id: teamId,
          scheduled_at: scheduledAt,
        });
        if (result) {
          onClose();
        }
      }
    } catch {
      toast.error('Failed to save meeting');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold text-gray-900">
            {meeting ? 'Reschedule Meeting' : 'Schedule L10 Meeting'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label
              htmlFor="scheduled_date"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              Date and Time
            </label>
            <input
              type="datetime-local"
              id="scheduled_date"
              value={scheduledDate}
              onChange={(e) => {
                setScheduledDate(e.target.value);
                if (errors.scheduledDate) {
                  setErrors({});
                }
              }}
              className={cn(
                'input w-full',
                errors.scheduledDate && 'border-danger-500 focus:border-danger-500 focus:ring-danger-500'
              )}
              disabled={isSubmitting}
            />
            {errors.scheduledDate && (
              <p className="mt-1 text-sm text-danger-600">{errors.scheduledDate}</p>
            )}
          </div>

          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="text-sm font-medium text-gray-700 mb-2">L10 Meeting Agenda</h4>
            <ul className="text-sm text-gray-600 space-y-1">
              <li>1. Segue (5 min) - Personal/professional best</li>
              <li>2. Scorecard Review (5 min) - Weekly metrics</li>
              <li>3. Rock Review (5 min) - Quarterly goals</li>
              <li>4. Headlines (5 min) - Customer/employee news</li>
              <li>5. To-Do Review (5 min) - Last week&apos;s tasks</li>
              <li>6. IDS (60 min) - Identify, Discuss, Solve</li>
              <li>7. Conclude (5 min) - Recap and rate</li>
            </ul>
            <p className="text-xs text-gray-500 mt-2">Total duration: 90 minutes</p>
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
                  {meeting ? 'Updating...' : 'Scheduling...'}
                </>
              ) : meeting ? (
                'Update Meeting'
              ) : (
                'Schedule Meeting'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
