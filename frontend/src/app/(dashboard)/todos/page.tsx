'use client';

import { useState } from 'react';
import {
  Plus,
  CheckCircle2,
  Circle,
  Calendar,
  User,
  Filter,
  Loader2,
  AlertCircle,
  MoreHorizontal,
  Edit3,
  Trash2,
  X,
  Clock,
} from 'lucide-react';
import { useTodos } from '@/hooks/useTodos';
import { useUsers } from '@/hooks/useUsers';
import { cn, formatDate } from '@/lib/utils';
import type { Todo } from '@/types';

export default function TodosPage() {
  const { currentUser, users } = useUsers();
  const {
    todos,
    isLoading,
    error,
    fetchTodos,
    createTodo,
    updateTodo,
    deleteTodo,
    toggleComplete,
    getStats,
    isOverdue,
  } = useTodos();

  const [showCompleted, setShowCompleted] = useState(false);
  const [filterAssignee, setFilterAssignee] = useState<number | 'all'>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingTodo, setEditingTodo] = useState<Todo | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);
  const [actionMenuOpen, setActionMenuOpen] = useState<number | null>(null);

  const stats = getStats();

  const getAssigneeName = (assigneeId: number) => {
    const user = users.find((u) => u.id === assigneeId);
    return user?.name || `User #${assigneeId}`;
  };

  const filteredTodos = todos
    .filter((t) => showCompleted || !t.is_done)
    .filter((t) => filterAssignee === 'all' || t.assignee_id === filterAssignee)
    .sort((a, b) => {
      // Sort by completion status first, then by due date
      if (a.is_done !== b.is_done) {
        return a.is_done ? 1 : -1;
      }
      return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
    });

  const handleDeleteTodo = async (id: number) => {
    const success = await deleteTodo(id);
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
        <h3 className="text-lg font-semibold text-danger-800 mb-2">Failed to load to-dos</h3>
        <p className="text-danger-600 mb-4">{error}</p>
        <button onClick={fetchTodos} className="btn-primary">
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
          <h1 className="text-2xl font-bold text-gray-900">To-Dos</h1>
          <p className="text-gray-600">Track action items from meetings</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          Add To-Do
        </button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Total To-Dos</p>
          <p className="text-2xl font-bold">{stats.total}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Pending</p>
          <p className="text-2xl font-bold text-blue-600">{stats.pending}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Overdue</p>
          <p className="text-2xl font-bold text-danger-600">{stats.overdue}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Completed</p>
          <p className="text-2xl font-bold text-success-600">{stats.completed}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showCompleted}
              onChange={(e) => setShowCompleted(e.target.checked)}
              className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
            />
            <span className="text-sm text-gray-700">Show completed</span>
          </label>
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-gray-400" />
          <select
            value={filterAssignee}
            onChange={(e) =>
              setFilterAssignee(e.target.value === 'all' ? 'all' : parseInt(e.target.value))
            }
            className="input w-auto"
          >
            <option value="all">All Assignees</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Todos List */}
      <div className="space-y-3">
        {filteredTodos.map((todo) => {
          const overdue = isOverdue(todo);

          return (
            <div
              key={todo.id}
              className={cn(
                'card flex items-start gap-4 transition-all relative',
                todo.is_done && 'bg-gray-50 opacity-75',
                overdue && !todo.is_done && 'border-l-4 border-l-danger-500',
                actionMenuOpen === todo.id && 'z-30'
              )}
            >
              <button
                onClick={() => toggleComplete(todo.id)}
                className="mt-1 flex-shrink-0"
              >
                {todo.is_done ? (
                  <CheckCircle2 className="w-6 h-6 text-success-500" />
                ) : (
                  <Circle
                    className={cn(
                      'w-6 h-6 hover:text-primary-500',
                      overdue ? 'text-danger-400' : 'text-gray-300'
                    )}
                  />
                )}
              </button>
              <div className="flex-1 min-w-0">
                <p
                  className={cn(
                    'font-medium',
                    todo.is_done ? 'text-gray-500 line-through' : 'text-gray-900'
                  )}
                >
                  {todo.description}
                </p>
                <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-gray-500">
                  <span className="flex items-center gap-1">
                    <User className="w-4 h-4" />
                    {getAssigneeName(todo.assignee_id)}
                  </span>
                  <span
                    className={cn(
                      'flex items-center gap-1',
                      overdue && !todo.is_done && 'text-danger-600 font-medium'
                    )}
                  >
                    <Calendar className="w-4 h-4" />
                    Due: {formatDate(todo.due_date)}
                    {overdue && !todo.is_done && ' (Overdue)'}
                  </span>
                  {todo.completed_at && (
                    <span className="flex items-center gap-1 text-success-600">
                      <Clock className="w-4 h-4" />
                      Completed: {formatDate(todo.completed_at)}
                    </span>
                  )}
                </div>
              </div>

              {/* Actions Menu */}
              <div className="relative">
                <button
                  onClick={() =>
                    setActionMenuOpen(actionMenuOpen === todo.id ? null : todo.id)
                  }
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <MoreHorizontal className="w-5 h-5 text-gray-400" />
                </button>

                {actionMenuOpen === todo.id && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setActionMenuOpen(null)}
                    />
                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50">
                      <button
                        onClick={() => {
                          setEditingTodo(todo);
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
                          toggleComplete(todo.id);
                          setActionMenuOpen(null);
                        }}
                        className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                      >
                        {todo.is_done ? (
                          <>
                            <Circle className="w-4 h-4" />
                            Mark as Pending
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            Mark as Complete
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => {
                          setShowDeleteConfirm(todo.id);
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
          );
        })}

        {/* Empty State */}
        {filteredTodos.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <CheckCircle2 className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <p className="mb-2">No to-dos found matching your filters.</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="text-primary-600 hover:text-primary-700 font-medium"
            >
              Create the first to-do
            </button>
          </div>
        )}
      </div>

      {/* Create/Edit Todo Modal */}
      {showCreateModal && (
        <TodoModal
          todo={editingTodo}
          users={users}
          currentUserId={currentUser?.id || 0}
          onClose={() => {
            setShowCreateModal(false);
            setEditingTodo(null);
          }}
          onCreate={createTodo}
          onUpdate={updateTodo}
        />
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Delete To-Do</h3>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete this to-do? This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowDeleteConfirm(null)} className="btn-secondary">
                Cancel
              </button>
              <button
                onClick={() => handleDeleteTodo(showDeleteConfirm)}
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

// Todo Modal Component
interface TodoModalProps {
  todo: Todo | null;
  users: { id: number; name: string }[];
  currentUserId: number;
  onClose: () => void;
  onCreate: (data: {
    description: string;
    assignee_id: number;
    due_date: string;
    meeting_id?: number;
  }) => Promise<Todo | null>;
  onUpdate: (
    id: number,
    data: {
      description?: string;
      due_date?: string;
      assignee_id?: number;
    }
  ) => Promise<Todo | null>;
}

function TodoModal({
  todo,
  users,
  currentUserId,
  onClose,
  onCreate,
  onUpdate,
}: TodoModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    description: todo?.description || '',
    assignee_id: todo?.assignee_id || currentUserId,
    due_date: todo?.due_date || getDefaultDueDate(),
  });
  const [errors, setErrors] = useState<{ description?: string; due_date?: string }>({});

  function getDefaultDueDate() {
    const date = new Date();
    date.setDate(date.getDate() + 7); // Default to 1 week from now
    return date.toISOString().split('T')[0];
  }

  const validateForm = () => {
    const newErrors: { description?: string; due_date?: string } = {};
    if (!formData.description.trim()) {
      newErrors.description = 'Description is required';
    }
    if (!formData.due_date) {
      newErrors.due_date = 'Due date is required';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      if (todo) {
        await onUpdate(todo.id, {
          description: formData.description,
          due_date: formData.due_date,
          assignee_id: formData.assignee_id,
        });
      } else {
        await onCreate({
          description: formData.description,
          assignee_id: formData.assignee_id,
          due_date: formData.due_date,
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
            {todo ? 'Edit To-Do' : 'Create To-Do'}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className={cn('input w-full h-24', errors.description && 'border-danger-500')}
              placeholder="What needs to be done?"
            />
            {errors.description && (
              <p className="mt-1 text-sm text-danger-600">{errors.description}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Assignee
              </label>
              <select
                value={formData.assignee_id}
                onChange={(e) =>
                  setFormData({ ...formData, assignee_id: parseInt(e.target.value) })
                }
                className="input w-full"
              >
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Due Date
              </label>
              <input
                type="date"
                value={formData.due_date}
                onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                className={cn('input w-full', errors.due_date && 'border-danger-500')}
              />
              {errors.due_date && (
                <p className="mt-1 text-sm text-danger-600">{errors.due_date}</p>
              )}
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
              ) : todo ? (
                'Update To-Do'
              ) : (
                'Create To-Do'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
