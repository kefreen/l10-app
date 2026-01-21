'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import type { Todo } from '@/types';
import { toast } from 'sonner';

interface UseTodosOptions {
  assigneeId?: number;
  isDone?: boolean;
}

interface CreateTodoData {
  description: string;
  assignee_id: number;
  due_date: string;
  meeting_id?: number;
}

interface UpdateTodoData {
  description?: string;
  due_date?: string;
  assignee_id?: number;
  is_done?: boolean;
}

export function useTodos(options: UseTodosOptions = {}) {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTodos = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await api.getTodos(options.assigneeId, options.isDone);
      setTodos(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to fetch todos';
      setError(message);
      toast.error('Failed to load to-dos');
    } finally {
      setIsLoading(false);
    }
  }, [options.assigneeId, options.isDone]);

  useEffect(() => {
    fetchTodos();
  }, [fetchTodos]);

  const createTodo = async (data: CreateTodoData): Promise<Todo | null> => {
    try {
      const newTodo = await api.createTodo(data);
      setTodos((prev) => [...prev, newTodo]);
      toast.success('To-do created successfully');
      return newTodo;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create to-do';
      toast.error(message);
      return null;
    }
  };

  const updateTodo = async (
    id: number,
    data: UpdateTodoData
  ): Promise<Todo | null> => {
    try {
      const updated = await api.updateTodo(id, data);
      setTodos((prev) =>
        prev.map((todo) => (todo.id === id ? updated : todo))
      );
      toast.success('To-do updated successfully');
      return updated;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update to-do';
      toast.error(message);
      return null;
    }
  };

  const deleteTodo = async (id: number): Promise<boolean> => {
    try {
      await api.deleteTodo(id);
      setTodos((prev) => prev.filter((todo) => todo.id !== id));
      toast.success('To-do deleted');
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to delete to-do';
      toast.error(message);
      return false;
    }
  };

  const toggleComplete = async (id: number): Promise<Todo | null> => {
    const todo = todos.find((t) => t.id === id);
    if (!todo) return null;

    try {
      const updated = await api.completeTodo(id, !todo.is_done);
      setTodos((prev) =>
        prev.map((t) => (t.id === id ? updated : t))
      );
      toast.success(updated.is_done ? 'To-do completed' : 'To-do marked as pending');
      return updated;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update to-do';
      toast.error(message);
      return null;
    }
  };

  const getStats = () => {
    const total = todos.length;
    const completed = todos.filter((t) => t.is_done).length;
    const pending = todos.filter((t) => !t.is_done).length;
    const today = new Date().toISOString().split('T')[0];
    const overdue = todos.filter(
      (t) => !t.is_done && t.due_date < today
    ).length;

    return { total, completed, pending, overdue };
  };

  const isOverdue = (todo: Todo): boolean => {
    if (todo.is_done) return false;
    const today = new Date().toISOString().split('T')[0];
    return todo.due_date < today;
  };

  return {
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
  };
}
