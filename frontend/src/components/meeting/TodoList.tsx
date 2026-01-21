'use client';

import { useState } from 'react';
import { cn, formatDate } from '@/lib/utils';
import type { Todo, User } from '@/types';
import { Check, Plus, Circle } from 'lucide-react';

interface TodoListProps {
  todos: Todo[];
  users: User[];
  onToggle: (todoId: number, isDone: boolean) => void;
  onAdd: (assigneeId: number, description: string, dueDate: string) => void;
}

export function TodoList({ todos, users, onToggle, onAdd }: TodoListProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newDescription, setNewDescription] = useState('');
  const [newAssignee, setNewAssignee] = useState<number | ''>('');
  const [newDueDate, setNewDueDate] = useState('');

  const completedCount = todos.filter((t) => t.is_done).length;
  const completionRate = todos.length > 0 ? (completedCount / todos.length) * 100 : 0;
  const isAboveTarget = completionRate >= 90;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (newDescription.trim() && newAssignee && newDueDate) {
      onAdd(newAssignee, newDescription, newDueDate);
      setNewDescription('');
      setNewAssignee('');
      setNewDueDate('');
      setShowAddForm(false);
    }
  };

  // Set default due date to 7 days from now
  const defaultDueDate = new Date();
  defaultDueDate.setDate(defaultDueDate.getDate() + 7);

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-2">To-Do Review</h3>
        <p className="text-gray-600 text-sm">
          Review last week's to-dos. Target: 90%+ completion rate.
        </p>
      </div>

      {/* Completion Rate */}
      <div className={cn(
        'rounded-lg p-4',
        isAboveTarget ? 'bg-success-50' : 'bg-warning-50'
      )}>
        <div className="flex items-center justify-between mb-2">
          <span className={cn(
            'font-medium',
            isAboveTarget ? 'text-success-700' : 'text-warning-700'
          )}>
            Completion Rate
          </span>
          <span className={cn(
            'text-2xl font-bold',
            isAboveTarget ? 'text-success-600' : 'text-warning-600'
          )}>
            {completionRate.toFixed(0)}%
          </span>
        </div>
        <div className="h-2 bg-white rounded-full overflow-hidden">
          <div
            className={cn(
              'h-full transition-all',
              isAboveTarget ? 'bg-success-500' : 'bg-warning-500'
            )}
            style={{ width: `${completionRate}%` }}
          />
        </div>
        <p className={cn(
          'text-sm mt-2',
          isAboveTarget ? 'text-success-600' : 'text-warning-600'
        )}>
          {completedCount} of {todos.length} completed
          {!isAboveTarget && ' (Target: 90%)'}
        </p>
      </div>

      {/* Todo Items */}
      <div className="space-y-2">
        {todos.map((todo) => {
          const assignee = users.find((u) => u.id === todo.assignee_id);
          return (
            <div
              key={todo.id}
              className={cn(
                'flex items-center gap-3 p-3 rounded-lg border transition-colors',
                todo.is_done
                  ? 'bg-gray-50 border-gray-200'
                  : 'bg-white border-gray-200 hover:border-gray-300'
              )}
            >
              <button
                onClick={() => onToggle(todo.id, !todo.is_done)}
                className={cn(
                  'w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors',
                  todo.is_done
                    ? 'bg-success-500 border-success-500 text-white'
                    : 'border-gray-300 hover:border-primary-500'
                )}
              >
                {todo.is_done ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Circle className="w-4 h-4 text-transparent" />
                )}
              </button>
              <div className="flex-1">
                <p className={cn(
                  'font-medium',
                  todo.is_done && 'line-through text-gray-500'
                )}>
                  {todo.description}
                </p>
                <p className="text-sm text-gray-500">
                  {assignee?.name || `User #${todo.assignee_id}`} · Due{' '}
                  {formatDate(todo.due_date)}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add New Todo */}
      {showAddForm ? (
        <form onSubmit={handleAdd} className="bg-gray-50 rounded-lg p-4 space-y-3">
          <input
            type="text"
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            className="input"
            placeholder="What needs to be done?"
            autoFocus
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={newAssignee}
              onChange={(e) => setNewAssignee(Number(e.target.value))}
              className="input"
            >
              <option value="">Assign to...</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={newDueDate}
              onChange={(e) => setNewDueDate(e.target.value)}
              className="input"
              defaultValue={defaultDueDate.toISOString().split('T')[0]}
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary btn-sm">
              Add To-Do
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
      ) : (
        <button
          onClick={() => setShowAddForm(true)}
          className="btn-secondary w-full flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Add New To-Do
        </button>
      )}
    </div>
  );
}
