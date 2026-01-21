'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Loader2,
  AlertCircle,
  CheckCircle,
  Clock,
  Users as UsersIcon,
} from 'lucide-react';
import { api } from '@/lib/api';
import { cn, getSectionName, L10_SECTIONS } from '@/lib/utils';
import type { Meeting, SectionType, User, Rock, Scorecard, Issue, Todo, Headline } from '@/types';

// Components
import { MeetingTimer } from '@/components/meeting/MeetingTimer';
import { ParticipantsList } from '@/components/meeting/ParticipantsList';
import { SegueSection } from '@/components/meeting/SegueSection';
import { ScorecardReview } from '@/components/meeting/ScorecardReview';
import { RockReview } from '@/components/meeting/RockReview';
import { HeadlinesSection } from '@/components/meeting/HeadlinesSection';
import { TodoList } from '@/components/meeting/TodoList';
import { IDSSection } from '@/components/meeting/IDSSection';
import { ConcludeSection } from '@/components/meeting/ConcludeSection';

export default function MeetingRunPage() {
  const params = useParams();
  const router = useRouter();
  const meetingId = Number(params.id);

  // State
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [rocks, setRocks] = useState<Rock[]>([]);
  const [scorecards, setScorecards] = useState<Scorecard[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [headlines, setHeadlines] = useState<Headline[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isTimerRunning, setIsTimerRunning] = useState(true);
  const [timerStartTime, setTimerStartTime] = useState<number>(Date.now());
  const [presentUserIds, setPresentUserIds] = useState<number[]>([]);

  // Segue updates
  const [segueUpdates, setSegueUpdates] = useState<
    Array<{ userId: number; userName: string; personal: string; professional: string }>
  >([]);

  // IDS state
  const [currentIssue, setCurrentIssue] = useState<Issue | undefined>(undefined);
  const [currentPhase, setCurrentPhase] = useState<'identify' | 'discuss' | 'solve' | undefined>(
    undefined
  );

  // Conclude ratings
  const [meetingRatings, setMeetingRatings] = useState<
    Array<{ userId: number; userName: string; rating: number }>
  >([]);
  const [newTodos, setNewTodos] = useState<Array<{ description: string; assignee: string }>>([]);

  // Load meeting data
  const loadMeetingData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const [meetingData, userData, teamData] = await Promise.all([
        api.getMeeting(meetingId),
        api.getCurrentUser(),
        api.getTeams(),
      ]);

      if (!meetingData) {
        throw new Error('Meeting not found');
      }

      if (meetingData.status !== 'in_progress') {
        toast.error('This meeting is not in progress');
        router.push('/meetings');
        return;
      }

      setMeeting(meetingData);
      setCurrentUser(userData);

      // Get team members
      const teamMembers = await api.getTeamMembers(meetingData.team_id);
      setUsers(teamMembers);
      setPresentUserIds(teamMembers.map((u) => u.id));

      // Load team data
      const [rocksData, scorecardsData, issuesData, todosData] = await Promise.all([
        api.getRocks(meetingData.team_id),
        api.getScorecards(meetingData.team_id),
        api.getIssues(meetingData.team_id),
        api.getTodos(),
      ]);

      setRocks(rocksData);
      setScorecards(scorecardsData);
      setIssues(issuesData);
      setTodos(todosData);

      // Load headlines for this meeting
      try {
        const headlinesData = await api.getMeetingHeadlines(meetingId);
        setHeadlines(headlinesData);
      } catch {
        setHeadlines([]);
      }

      // Set timer start time
      if (meetingData.started_at) {
        const currentSection = meetingData.sections.find(
          (s) => s.section_type === meetingData.current_section && s.started_at
        );
        if (currentSection?.started_at) {
          setTimerStartTime(new Date(currentSection.started_at).getTime());
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load meeting';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [meetingId, router]);

  useEffect(() => {
    loadMeetingData();
  }, [loadMeetingData]);

  // Section navigation
  const handleNextSection = async () => {
    if (!meeting) return;

    try {
      const updated = await api.advanceMeetingSection(meetingId);
      setMeeting(updated);
      setTimerStartTime(Date.now());
      setIsTimerRunning(true);
      toast.success(`Advanced to ${getSectionName(updated.current_section || '')}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to advance section';
      toast.error(message);
    }
  };

  // End meeting
  const handleEndMeeting = async () => {
    if (!meeting) return;

    try {
      const avgRating =
        meetingRatings.length > 0
          ? meetingRatings.reduce((sum, r) => sum + r.rating, 0) / meetingRatings.length
          : undefined;

      await api.endMeeting(meetingId, avgRating);
      toast.success('Meeting completed!');
      router.push(`/meetings/${meetingId}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to end meeting';
      toast.error(message);
    }
  };

  // Toggle user presence
  const handleTogglePresence = (userId: number) => {
    setPresentUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  // Segue handler
  const handleSegueSubmit = (personal: string, professional: string) => {
    if (!currentUser) return;
    setSegueUpdates((prev) => [
      ...prev,
      {
        userId: currentUser.id,
        userName: currentUser.name,
        personal,
        professional,
      },
    ]);
    toast.success('Update shared!');
  };

  // Scorecard handler
  const handleScorecardUpdate = async (scorecardId: number, value: number) => {
    try {
      const today = new Date().toISOString().split('T')[0];
      await api.addScorecardEntry(scorecardId, {
        week_date: today,
        value,
      });
      toast.success('Value updated');
    } catch {
      toast.error('Failed to update scorecard');
    }
  };

  // Rock status handler
  const handleRockStatusUpdate = async (rockId: number, status: string) => {
    try {
      const updated = await api.updateRockStatus(rockId, status);
      setRocks((prev) => prev.map((r) => (r.id === rockId ? updated : r)));
    } catch {
      toast.error('Failed to update rock status');
    }
  };

  // Headlines handler
  const handleAddHeadline = async (type: string, content: string) => {
    if (!currentUser) return;
    try {
      const headline = await api.createHeadline(meetingId, {
        type,
        content,
        user_id: currentUser.id,
      });
      setHeadlines((prev) => [...prev, headline]);
      toast.success('Headline shared!');
    } catch {
      toast.error('Failed to add headline');
    }
  };

  // Todo handlers
  const handleTodoToggle = async (todoId: number, isDone: boolean) => {
    try {
      const updated = await api.completeTodo(todoId, isDone);
      setTodos((prev) => prev.map((t) => (t.id === todoId ? updated : t)));
    } catch {
      toast.error('Failed to update todo');
    }
  };

  const handleTodoAdd = async (assigneeId: number, description: string, dueDate: string) => {
    try {
      const newTodo = await api.createTodo({
        assignee_id: assigneeId,
        description,
        due_date: dueDate,
        meeting_id: meetingId,
      });
      setTodos((prev) => [...prev, newTodo]);
      const assignee = users.find((u) => u.id === assigneeId);
      setNewTodos((prev) => [...prev, { description, assignee: assignee?.name || 'Unknown' }]);
      toast.success('To-do created!');
    } catch {
      toast.error('Failed to create todo');
    }
  };

  // Issue handlers
  const handleAddIssue = async (title: string, description: string) => {
    if (!currentUser) return;
    try {
      const issue = await api.createIssue({
        team_id: meeting?.team_id,
        created_by: currentUser.id,
        title,
        description,
        priority: 'medium',
        status: 'open',
      });
      setIssues((prev) => [...prev, issue]);
      toast.success('Issue added!');
    } catch {
      toast.error('Failed to add issue');
    }
  };

  const handleStartIDS = (issueId: number, phase: 'identify' | 'discuss' | 'solve') => {
    const issue = issues.find((i) => i.id === issueId);
    setCurrentIssue(issue);
    setCurrentPhase(phase);
  };

  const handleSolveIssue = async (issueId: number, resolution: string) => {
    try {
      const solved = await api.solveIssue(issueId, resolution);
      setIssues((prev) => prev.map((i) => (i.id === issueId ? solved : i)));
      setCurrentIssue(undefined);
      setCurrentPhase(undefined);
      toast.success('Issue solved!');
    } catch {
      toast.error('Failed to solve issue');
    }
  };

  // Rating handler
  const handleRating = (rating: number) => {
    if (!currentUser) return;
    setMeetingRatings((prev) => {
      const existing = prev.findIndex((r) => r.userId === currentUser.id);
      if (existing >= 0) {
        const updated = [...prev];
        updated[existing] = { userId: currentUser.id, userName: currentUser.name, rating };
        return updated;
      }
      return [...prev, { userId: currentUser.id, userName: currentUser.name, rating }];
    });
  };

  // Render section content
  const renderSectionContent = () => {
    if (!meeting?.current_section) return null;

    switch (meeting.current_section) {
      case 'segue':
        return (
          <SegueSection users={users} onSubmit={handleSegueSubmit} updates={segueUpdates} />
        );

      case 'scorecard':
        return <ScorecardReview scorecards={scorecards} onUpdate={handleScorecardUpdate} />;

      case 'rock_review':
        return (
          <RockReview rocks={rocks} users={users} onUpdateStatus={handleRockStatusUpdate} />
        );

      case 'headlines':
        return (
          <HeadlinesSection
            headlines={headlines}
            users={users}
            currentUserId={currentUser?.id || 0}
            onAdd={handleAddHeadline}
          />
        );

      case 'todo_review':
        return (
          <TodoList
            todos={todos}
            users={users}
            onToggle={handleTodoToggle}
            onAdd={handleTodoAdd}
          />
        );

      case 'ids':
        return (
          <IDSSection
            issues={issues}
            onAddIssue={handleAddIssue}
            onPrioritize={() => {}}
            onStartIDS={handleStartIDS}
            onSolve={handleSolveIssue}
            currentIssue={currentIssue}
            currentPhase={currentPhase}
          />
        );

      case 'conclude':
        return (
          <ConcludeSection
            todos={newTodos}
            onRating={handleRating}
            onComplete={handleEndMeeting}
            ratings={meetingRatings}
          />
        );

      default:
        return <p>Unknown section</p>;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[600px] flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-primary-600 mx-auto mb-4" />
          <p className="text-gray-600">Loading meeting...</p>
        </div>
      </div>
    );
  }

  if (error || !meeting) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-danger-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-danger-800 mb-2">Failed to load meeting</h3>
          <p className="text-danger-600 mb-4">{error || 'Meeting not found'}</p>
          <Link href="/meetings" className="btn-primary">
            Back to Meetings
          </Link>
        </div>
      </div>
    );
  }

  const currentSectionIndex = L10_SECTIONS.indexOf(meeting.current_section as SectionType);

  return (
    <div className="max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link
            href="/meetings"
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">L10 Meeting</h1>
            <p className="text-gray-600">In Progress</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-gray-600">
            <UsersIcon className="w-5 h-5" />
            <span>{presentUserIds.length} present</span>
          </div>
          <div className="flex items-center gap-2 text-gray-600">
            <Clock className="w-5 h-5" />
            <span>90 min total</span>
          </div>
        </div>
      </div>

      {/* Section Progress */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6">
        <div className="flex items-center justify-between">
          {L10_SECTIONS.map((section, idx) => {
            const isComplete = idx < currentSectionIndex;
            const isCurrent = idx === currentSectionIndex;

            return (
              <div key={section} className="flex items-center">
                <div className="flex flex-col items-center">
                  <div
                    className={cn(
                      'w-10 h-10 rounded-full flex items-center justify-center font-medium transition-colors',
                      isComplete && 'bg-success-500 text-white',
                      isCurrent && 'bg-primary-500 text-white ring-4 ring-primary-100',
                      !isComplete && !isCurrent && 'bg-gray-100 text-gray-400'
                    )}
                  >
                    {isComplete ? (
                      <CheckCircle className="w-5 h-5" />
                    ) : (
                      <span>{idx + 1}</span>
                    )}
                  </div>
                  <span
                    className={cn(
                      'text-xs mt-1 text-center max-w-[60px]',
                      isCurrent ? 'text-primary-600 font-medium' : 'text-gray-500'
                    )}
                  >
                    {getSectionName(section)}
                  </span>
                </div>
                {idx < L10_SECTIONS.length - 1 && (
                  <div
                    className={cn(
                      'w-12 h-1 mx-1',
                      idx < currentSectionIndex ? 'bg-success-500' : 'bg-gray-200'
                    )}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Timer & Participants */}
        <div className="space-y-6">
          <MeetingTimer
            section={meeting.current_section as SectionType}
            isRunning={isTimerRunning}
            onStart={() => setIsTimerRunning(true)}
            onPause={() => setIsTimerRunning(false)}
            onSkip={handleNextSection}
            onTimeUp={() => toast.info('Time is up for this section!')}
            startTime={timerStartTime}
          />

          <ParticipantsList
            users={users}
            presentIds={presentUserIds}
            currentUserId={currentUser?.id || 0}
            onTogglePresence={handleTogglePresence}
            facilitatorId={currentUser?.id}
          />
        </div>

        {/* Right Column - Section Content */}
        <div className="lg:col-span-2">
          <div className="card min-h-[500px]">{renderSectionContent()}</div>
        </div>
      </div>
    </div>
  );
}
