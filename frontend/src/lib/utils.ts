import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, formatDistanceToNow, parseISO } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'MMM d, yyyy');
}

export function formatDateTime(date: string | Date): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'MMM d, yyyy h:mm a');
}

export function formatTime(date: string | Date): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'h:mm a');
}

export function formatRelative(date: string | Date): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return formatDistanceToNow(d, { addSuffix: true });
}

export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
}

export function formatQuarter(date: Date = new Date()): string {
  const quarter = Math.ceil((date.getMonth() + 1) / 3);
  return `Q${quarter} ${date.getFullYear()}`;
}

export function getWeekStart(date: Date = new Date()): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust for Monday start
  return new Date(d.setDate(diff));
}

export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

export function formatNumber(value: number, decimals: number = 0): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    on_track: 'text-success-600 bg-success-50',
    off_track: 'text-danger-600 bg-danger-50',
    completed: 'text-primary-600 bg-primary-50',
    dropped: 'text-gray-500 bg-gray-100',
    open: 'text-warning-600 bg-warning-50',
    in_progress: 'text-primary-600 bg-primary-50',
    solved: 'text-success-600 bg-success-50',
    scheduled: 'text-gray-600 bg-gray-100',
    cancelled: 'text-danger-600 bg-danger-50',
  };
  return colors[status] || 'text-gray-600 bg-gray-100';
}

export function getPriorityColor(priority: string): string {
  const colors: Record<string, string> = {
    high: 'text-danger-600 bg-danger-50',
    medium: 'text-warning-600 bg-warning-50',
    low: 'text-gray-500 bg-gray-100',
  };
  return colors[priority] || 'text-gray-600 bg-gray-100';
}

export function getSectionName(section: string): string {
  const names: Record<string, string> = {
    segue: 'Segue',
    scorecard: 'Scorecard',
    rock_review: 'Rock Review',
    headlines: 'Headlines',
    todo_review: 'To-Do Review',
    ids: 'IDS',
    conclude: 'Conclude',
  };
  return names[section] || section;
}

export function getSectionDuration(section: string): number {
  const durations: Record<string, number> = {
    segue: 5,
    scorecard: 5,
    rock_review: 5,
    headlines: 5,
    todo_review: 5,
    ids: 60,
    conclude: 5,
  };
  return durations[section] || 5;
}

export const L10_SECTIONS = [
  'segue',
  'scorecard',
  'rock_review',
  'headlines',
  'todo_review',
  'ids',
  'conclude',
] as const;
