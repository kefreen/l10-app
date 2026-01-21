'use client';

import { useState } from 'react';
import { cn, getPriorityColor } from '@/lib/utils';
import type { Issue, Todo } from '@/types';
import {
  GripVertical,
  Plus,
  MessageSquare,
  Check,
  Lightbulb,
} from 'lucide-react';

interface IDSSectionProps {
  issues: Issue[];
  onAddIssue: (title: string, description: string) => void;
  onPrioritize: (issueId: number, rank: number) => void;
  onStartIDS: (issueId: number, phase: 'identify' | 'discuss' | 'solve') => void;
  onSolve: (issueId: number, resolution: string, todos: Partial<Todo>[]) => void;
  currentIssue?: Issue;
  currentPhase?: 'identify' | 'discuss' | 'solve';
  aiGuidance?: string;
}

export function IDSSection({
  issues,
  onAddIssue,
  onPrioritize,
  onStartIDS,
  onSolve,
  currentIssue,
  currentPhase,
  aiGuidance,
}: IDSSectionProps) {
  const [newIssueTitle, setNewIssueTitle] = useState('');
  const [newIssueDescription, setNewIssueDescription] = useState('');
  const [resolution, setResolution] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  const handleAddIssue = (e: React.FormEvent) => {
    e.preventDefault();
    if (newIssueTitle.trim()) {
      onAddIssue(newIssueTitle, newIssueDescription);
      setNewIssueTitle('');
      setNewIssueDescription('');
      setShowAddForm(false);
    }
  };

  const sortedIssues = [...issues].sort((a, b) => b.rank - a.rank);
  const openIssues = sortedIssues.filter((i) => i.status === 'open');

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-2">IDS (Identify, Discuss, Solve)</h3>
        <p className="text-gray-600 text-sm">
          Work through issues using the IDS methodology. Start with the highest
          priority issues.
        </p>
      </div>

      {/* AI Guidance */}
      {aiGuidance && (
        <div className="bg-primary-50 border border-primary-200 rounded-lg p-4 flex gap-3">
          <Lightbulb className="w-5 h-5 text-primary-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-primary-900 mb-1">AI Facilitator</p>
            <p className="text-sm text-primary-700">{aiGuidance}</p>
          </div>
        </div>
      )}

      {/* Current Issue Being Discussed */}
      {currentIssue && (
        <div className="card border-2 border-primary-500">
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-semibold text-lg">{currentIssue.title}</h4>
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'badge',
                  currentPhase === 'identify' && 'bg-warning-50 text-warning-600',
                  currentPhase === 'discuss' && 'bg-primary-50 text-primary-600',
                  currentPhase === 'solve' && 'bg-success-50 text-success-600'
                )}
              >
                {currentPhase?.toUpperCase()}
              </span>
            </div>
          </div>

          {currentIssue.description && (
            <p className="text-gray-600 mb-4">{currentIssue.description}</p>
          )}

          {/* IDS Phase Progress */}
          <div className="flex items-center gap-4 mb-6">
            {(['identify', 'discuss', 'solve'] as const).map((phase, idx) => (
              <button
                key={phase}
                onClick={() => onStartIDS(currentIssue.id, phase)}
                className={cn(
                  'flex items-center gap-2 px-4 py-2 rounded-lg transition-colors',
                  currentPhase === phase
                    ? 'bg-primary-100 text-primary-700 font-medium'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                )}
              >
                <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center text-sm font-medium">
                  {idx + 1}
                </span>
                <span className="capitalize">{phase}</span>
              </button>
            ))}
          </div>

          {/* Solve Form */}
          {currentPhase === 'solve' && (
            <div className="border-t pt-4">
              <label className="label">Resolution & To-Dos</label>
              <textarea
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
                className="input h-24 mb-4"
                placeholder="What's the solution? What to-dos need to be created?"
              />
              <button
                onClick={() => {
                  onSolve(currentIssue.id, resolution, []);
                  setResolution('');
                }}
                className="btn-primary flex items-center gap-2"
              >
                <Check className="w-4 h-4" />
                Mark as Solved
              </button>
            </div>
          )}
        </div>
      )}

      {/* Issue List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="font-medium text-gray-700">
            Issues List ({openIssues.length})
          </h4>
          <button
            onClick={() => setShowAddForm(true)}
            className="btn-ghost btn-sm flex items-center gap-1"
          >
            <Plus className="w-4 h-4" />
            Add Issue
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleAddIssue}
            className="bg-gray-50 rounded-lg p-4 space-y-3"
          >
            <input
              type="text"
              value={newIssueTitle}
              onChange={(e) => setNewIssueTitle(e.target.value)}
              className="input"
              placeholder="Issue title..."
              autoFocus
            />
            <textarea
              value={newIssueDescription}
              onChange={(e) => setNewIssueDescription(e.target.value)}
              className="input h-20"
              placeholder="Description (optional)..."
            />
            <div className="flex gap-2">
              <button type="submit" className="btn-primary btn-sm">
                Add Issue
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="btn-ghost btn-sm"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="space-y-2">
          {openIssues.map((issue, index) => (
            <div
              key={issue.id}
              className={cn(
                'flex items-center gap-3 p-3 bg-white rounded-lg border transition-colors',
                currentIssue?.id === issue.id
                  ? 'border-primary-500 bg-primary-50'
                  : 'border-gray-200 hover:border-gray-300'
              )}
            >
              <GripVertical className="w-4 h-4 text-gray-400 cursor-grab" />
              <span className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-xs font-medium">
                {index + 1}
              </span>
              <div className="flex-1">
                <p className="font-medium">{issue.title}</p>
                {issue.description && (
                  <p className="text-sm text-gray-500 truncate">
                    {issue.description}
                  </p>
                )}
              </div>
              <span className={cn('badge', getPriorityColor(issue.priority))}>
                {issue.priority}
              </span>
              <button
                onClick={() => onStartIDS(issue.id, 'identify')}
                className="btn-primary btn-sm flex items-center gap-1"
              >
                <MessageSquare className="w-3 h-3" />
                IDS
              </button>
            </div>
          ))}

          {openIssues.length === 0 && !showAddForm && (
            <div className="text-center py-8 text-gray-500">
              <p>No open issues.</p>
              <button
                onClick={() => setShowAddForm(true)}
                className="text-primary-600 hover:text-primary-700 mt-2"
              >
                Add your first issue
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
