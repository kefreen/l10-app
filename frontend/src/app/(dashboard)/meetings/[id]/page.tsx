'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Loader2,
  AlertCircle,
  Calendar,
  Clock,
  Star,
  CheckCircle,
  Users,
  Target,
  MessageSquare,
  ListTodo,
  Lightbulb,
} from 'lucide-react';
import { api } from '@/lib/api';
import { cn, formatDateTime, formatDuration, getSectionName } from '@/lib/utils';
import type { Meeting } from '@/types';

export default function MeetingSummaryPage() {
  const params = useParams();
  const meetingId = Number(params.id);

  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMeeting = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const [meetingData, notesData] = await Promise.all([
        api.getMeeting(meetingId),
        api.getMeetingNotes(meetingId),
      ]);

      setMeeting(meetingData);
      setNotes(notesData.notes);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load meeting';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [meetingId]);

  useEffect(() => {
    loadMeeting();
  }, [loadMeeting]);

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    );
  }

  if (error || !meeting) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-danger-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-danger-800 mb-2">
            Failed to load meeting
          </h3>
          <p className="text-danger-600 mb-4">{error || 'Meeting not found'}</p>
          <Link href="/meetings" className="btn-primary">
            Back to Meetings
          </Link>
        </div>
      </div>
    );
  }

  // Calculate meeting duration
  const duration =
    meeting.started_at && meeting.ended_at
      ? Math.floor(
          (new Date(meeting.ended_at).getTime() - new Date(meeting.started_at).getTime()) /
            1000
        )
      : null;

  // Group sections by completion
  const completedSections = meeting.sections.filter((s) => s.ended_at);

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link
          href="/meetings"
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Meeting Summary</h1>
          <p className="text-gray-600">{formatDateTime(meeting.scheduled_at)}</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="card text-center">
          <Calendar className="w-6 h-6 text-primary-600 mx-auto mb-2" />
          <p className="text-sm text-gray-500">Date</p>
          <p className="font-medium">
            {new Date(meeting.scheduled_at).toLocaleDateString()}
          </p>
        </div>

        <div className="card text-center">
          <Clock className="w-6 h-6 text-primary-600 mx-auto mb-2" />
          <p className="text-sm text-gray-500">Duration</p>
          <p className="font-medium">
            {duration ? formatDuration(duration) : '-'}
          </p>
        </div>

        <div className="card text-center">
          <Star className="w-6 h-6 text-warning-500 mx-auto mb-2" />
          <p className="text-sm text-gray-500">Rating</p>
          <p className="font-medium">
            {meeting.rating_avg ? meeting.rating_avg.toFixed(1) : '-'} / 10
          </p>
        </div>

        <div className="card text-center">
          <CheckCircle className="w-6 h-6 text-success-600 mx-auto mb-2" />
          <p className="text-sm text-gray-500">Status</p>
          <p className="font-medium capitalize">{meeting.status.replace('_', ' ')}</p>
        </div>
      </div>

      {/* Sections Timeline */}
      <div className="card mb-8">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Clock className="w-5 h-5 text-gray-400" />
          Meeting Timeline
        </h2>

        <div className="space-y-4">
          {meeting.sections
            .sort(
              (a, b) =>
                new Date(a.started_at || 0).getTime() -
                new Date(b.started_at || 0).getTime()
            )
            .map((section, idx) => {
              const sectionDuration =
                section.started_at && section.ended_at
                  ? Math.floor(
                      (new Date(section.ended_at).getTime() -
                        new Date(section.started_at).getTime()) /
                        1000
                    )
                  : null;

              const wasOvertime = sectionDuration
                ? sectionDuration > section.duration_minutes * 60
                : false;

              return (
                <div key={section.id} className="flex items-start gap-4">
                  <div
                    className={cn(
                      'w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium',
                      section.ended_at
                        ? 'bg-success-100 text-success-600'
                        : 'bg-gray-100 text-gray-400'
                    )}
                  >
                    {idx + 1}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium">
                        {getSectionName(section.section_type)}
                      </h4>
                      <div className="flex items-center gap-2 text-sm">
                        {sectionDuration && (
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded',
                              wasOvertime
                                ? 'bg-warning-50 text-warning-600'
                                : 'bg-gray-100 text-gray-600'
                            )}
                          >
                            {formatDuration(sectionDuration)}
                            {wasOvertime && ' (overtime)'}
                          </span>
                        )}
                      </div>
                    </div>
                    {section.notes && (
                      <p className="text-sm text-gray-600 mt-1">{section.notes}</p>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      {/* AI Notes */}
      {notes && notes !== 'No notes available yet' && (
        <div className="card mb-8">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-primary-600" />
            AI Meeting Notes
          </h2>
          <div className="prose prose-sm max-w-none">
            <p className="text-gray-700 whitespace-pre-wrap">{notes}</p>
          </div>
        </div>
      )}

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="card">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-primary-50 rounded-lg">
              <Target className="w-5 h-5 text-primary-600" />
            </div>
            <h3 className="font-medium">Rocks Reviewed</h3>
          </div>
          <p className="text-2xl font-bold text-gray-900">-</p>
          <p className="text-sm text-gray-500">quarterly goals discussed</p>
        </div>

        <div className="card">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-success-50 rounded-lg">
              <MessageSquare className="w-5 h-5 text-success-600" />
            </div>
            <h3 className="font-medium">Issues Solved</h3>
          </div>
          <p className="text-2xl font-bold text-gray-900">-</p>
          <p className="text-sm text-gray-500">via IDS process</p>
        </div>

        <div className="card">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-warning-50 rounded-lg">
              <ListTodo className="w-5 h-5 text-warning-600" />
            </div>
            <h3 className="font-medium">To-Dos Created</h3>
          </div>
          <p className="text-2xl font-bold text-gray-900">-</p>
          <p className="text-sm text-gray-500">action items assigned</p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex justify-center gap-4">
        <Link href="/meetings" className="btn-secondary">
          Back to Meetings
        </Link>
        {meeting.status === 'completed' && (
          <button
            onClick={() => {
              // TODO: Export meeting summary
              alert('Export functionality coming soon!');
            }}
            className="btn-primary"
          >
            Export Summary
          </button>
        )}
      </div>
    </div>
  );
}
