'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Calendar,
  CheckCircle,
  Clock,
  Database,
  Loader2,
  MessageSquare,
  RefreshCw,
  Server,
  Star,
  Target,
  TrendingDown,
  TrendingUp,
  Users,
  ListTodo,
  Zap,
} from 'lucide-react';
import { api } from '@/lib/api';
import { cn, formatDateTime } from '@/lib/utils';
import type { ObservabilityDashboard, ActivityItem } from '@/types';

export default function ObservabilityPage() {
  const [dashboard, setDashboard] = useState<ObservabilityDashboard | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [autoRefresh, setAutoRefresh] = useState(true);

  const loadDashboard = useCallback(async () => {
    try {
      setError(null);
      const data = await api.getObservabilityDashboard();
      setDashboard(data);
      setLastRefresh(new Date());
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load dashboard';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Auto-refresh every 30 seconds
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(loadDashboard, 30000);
    return () => clearInterval(interval);
  }, [autoRefresh, loadDashboard]);

  const formatUptime = (seconds: number) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    if (days > 0) return `${days}d ${hours}h ${minutes}m`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'meeting':
        return <Calendar className="w-4 h-4 text-primary-600" />;
      case 'issue':
        return <AlertTriangle className="w-4 h-4 text-warning-600" />;
      case 'todo':
        return <ListTodo className="w-4 h-4 text-success-600" />;
      case 'rock':
        return <Target className="w-4 h-4 text-purple-600" />;
      default:
        return <Activity className="w-4 h-4 text-gray-600" />;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    );
  }

  if (error || !dashboard) {
    return (
      <div className="bg-danger-50 border border-danger-200 rounded-lg p-6 text-center">
        <AlertCircle className="w-12 h-12 text-danger-600 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-danger-800 mb-2">Failed to load dashboard</h3>
        <p className="text-danger-600 mb-4">{error || 'Unknown error'}</p>
        <button onClick={loadDashboard} className="btn-primary">
          Try Again
        </button>
      </div>
    );
  }

  const { system, meetings, scorecards, rocks, issues, todos, users, recent_activity } = dashboard;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Observability Dashboard</h1>
          <p className="text-gray-600">Monitor your L10 application health and metrics</p>
        </div>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            Auto-refresh
          </label>
          <button
            onClick={loadDashboard}
            className="btn-secondary flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      {/* System Health */}
      <div className="card bg-gradient-to-r from-gray-900 to-gray-800 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/10 rounded-lg">
              <Server className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">System Status</h2>
              <p className="text-gray-300 text-sm">Last updated: {lastRefresh.toLocaleTimeString()}</p>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-center">
              <p className="text-xs text-gray-400 uppercase">Status</p>
              <div className="flex items-center gap-2">
                <div className={cn(
                  'w-2 h-2 rounded-full',
                  system.status === 'healthy' ? 'bg-green-400 animate-pulse' : 'bg-red-400'
                )} />
                <span className="font-medium capitalize">{system.status}</span>
              </div>
            </div>
            <div className="text-center">
              <p className="text-xs text-gray-400 uppercase">Version</p>
              <p className="font-medium">{system.version}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-gray-400 uppercase">Uptime</p>
              <p className="font-medium">{formatUptime(system.uptime_seconds)}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-gray-400 uppercase">Database</p>
              <div className="flex items-center gap-1">
                <Database className="w-4 h-4" />
                <span className={cn(
                  'font-medium',
                  system.database_connected ? 'text-green-400' : 'text-red-400'
                )}>
                  {system.database_connected ? 'Connected' : 'Disconnected'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* User & Organization Stats */}
      <div className="grid grid-cols-4 gap-4">
        <div className="card">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary-50 rounded-lg">
              <Users className="w-5 h-5 text-primary-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{users.total_users}</p>
              <p className="text-sm text-gray-500">Total Users</p>
            </div>
          </div>
          <p className="text-xs text-gray-400 mt-2">{users.active_users} active</p>
        </div>
        <div className="card">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-50 rounded-lg">
              <Users className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{users.total_teams}</p>
              <p className="text-sm text-gray-500">Teams</p>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-50 rounded-lg">
              <Zap className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{users.total_organizations}</p>
              <p className="text-sm text-gray-500">Organizations</p>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-50 rounded-lg">
              <Activity className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{recent_activity.length}</p>
              <p className="text-sm text-gray-500">Recent Activities</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Meetings */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary-600" />
              Meetings
            </h3>
            <span className="text-2xl font-bold">{meetings.total}</span>
          </div>
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Completed (Week)</span>
              <span className="font-medium">{meetings.completed_this_week}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Completed (Month)</span>
              <span className="font-medium">{meetings.completed_this_month}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Avg Rating</span>
              <span className="font-medium flex items-center gap-1">
                {meetings.avg_rating ? (
                  <>
                    <Star className="w-4 h-4 text-warning-500" />
                    {meetings.avg_rating.toFixed(1)}
                  </>
                ) : '-'}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Avg Duration</span>
              <span className="font-medium flex items-center gap-1">
                <Clock className="w-4 h-4 text-gray-400" />
                {meetings.avg_duration_minutes && meetings.avg_duration_minutes > 0
                  ? `${Math.round(meetings.avg_duration_minutes)}m`
                  : '-'}
              </span>
            </div>
            <div className="pt-2 border-t">
              <p className="text-xs text-gray-500 mb-2">By Status</p>
              <div className="flex gap-2 flex-wrap">
                {Object.entries(meetings.by_status).map(([status, count]) => (
                  <span
                    key={status}
                    className={cn(
                      'px-2 py-1 rounded text-xs font-medium',
                      status === 'completed' && 'bg-success-100 text-success-700',
                      status === 'in_progress' && 'bg-primary-100 text-primary-700',
                      status === 'scheduled' && 'bg-gray-100 text-gray-700',
                      status === 'cancelled' && 'bg-danger-100 text-danger-700',
                    )}
                  >
                    {status}: {count}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Scorecards */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-primary-600" />
              Scorecards
            </h3>
            <span className="text-2xl font-bold">{scorecards.total}</span>
          </div>
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Active</span>
              <span className="font-medium">{scorecards.active}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">On Track</span>
              <span className="font-medium text-success-600 flex items-center gap-1">
                <TrendingUp className="w-4 h-4" />
                {scorecards.on_track}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Off Track</span>
              <span className="font-medium text-danger-600 flex items-center gap-1">
                <TrendingDown className="w-4 h-4" />
                {scorecards.off_track}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Entries (Week)</span>
              <span className="font-medium">{scorecards.entries_this_week}</span>
            </div>
            <div className="pt-2 border-t">
              <p className="text-xs text-gray-500 mb-2">On Track Rate</p>
              <div className="flex items-center gap-3">
                <div className="flex-1 bg-gray-200 rounded-full h-2">
                  <div
                    className={cn(
                      'h-2 rounded-full',
                      scorecards.on_track_percentage >= 80 ? 'bg-success-500' :
                      scorecards.on_track_percentage >= 50 ? 'bg-warning-500' : 'bg-danger-500'
                    )}
                    style={{ width: `${scorecards.on_track_percentage}%` }}
                  />
                </div>
                <span className="text-sm font-medium">{scorecards.on_track_percentage}%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Rocks */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <Target className="w-5 h-5 text-purple-600" />
              Rocks
            </h3>
            <span className="text-2xl font-bold">{rocks.total}</span>
          </div>
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Active</span>
              <span className="font-medium">{rocks.active}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Completion Rate</span>
              <span className="font-medium">{rocks.completion_rate}%</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Avg Progress</span>
              <span className="font-medium">{rocks.avg_completion_percentage}%</span>
            </div>
            <div className="pt-2 border-t">
              <p className="text-xs text-gray-500 mb-2">By Status</p>
              <div className="flex gap-2 flex-wrap">
                {Object.entries(rocks.by_status).map(([status, count]) => (
                  <span
                    key={status}
                    className={cn(
                      'px-2 py-1 rounded text-xs font-medium',
                      status === 'on_track' && 'bg-success-100 text-success-700',
                      status === 'at_risk' && 'bg-warning-100 text-warning-700',
                      status === 'off_track' && 'bg-danger-100 text-danger-700',
                      status === 'completed' && 'bg-primary-100 text-primary-700',
                      status === 'dropped' && 'bg-gray-100 text-gray-700',
                    )}
                  >
                    {status.replace('_', ' ')}: {count}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Issues */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-warning-600" />
              Issues
            </h3>
            <span className="text-2xl font-bold">{issues.total}</span>
          </div>
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Solved (Week)</span>
              <span className="font-medium text-success-600">{issues.solved_this_week}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Avg Resolution</span>
              <span className="font-medium">
                {issues.avg_resolution_time_days
                  ? `${issues.avg_resolution_time_days.toFixed(1)} days`
                  : '-'}
              </span>
            </div>
            <div className="pt-2 border-t">
              <p className="text-xs text-gray-500 mb-2">By Status</p>
              <div className="flex gap-2 flex-wrap">
                {Object.entries(issues.by_status).map(([status, count]) => (
                  <span
                    key={status}
                    className={cn(
                      'px-2 py-1 rounded text-xs font-medium',
                      status === 'open' && 'bg-danger-100 text-danger-700',
                      status === 'in_progress' && 'bg-warning-100 text-warning-700',
                      status === 'solved' && 'bg-success-100 text-success-700',
                      status === 'dropped' && 'bg-gray-100 text-gray-700',
                    )}
                  >
                    {status.replace('_', ' ')}: {count}
                  </span>
                ))}
              </div>
            </div>
            <div className="pt-2 border-t">
              <p className="text-xs text-gray-500 mb-2">By Priority</p>
              <div className="flex gap-2 flex-wrap">
                {Object.entries(issues.by_priority).map(([priority, count]) => (
                  <span
                    key={priority}
                    className={cn(
                      'px-2 py-1 rounded text-xs font-medium',
                      priority === 'high' && 'bg-danger-100 text-danger-700',
                      priority === 'medium' && 'bg-warning-100 text-warning-700',
                      priority === 'low' && 'bg-gray-100 text-gray-700',
                    )}
                  >
                    {priority}: {count}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Todos */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <ListTodo className="w-5 h-5 text-success-600" />
              To-Dos
            </h3>
            <span className="text-2xl font-bold">{todos.total}</span>
          </div>
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Completed</span>
              <span className="font-medium text-success-600 flex items-center gap-1">
                <CheckCircle className="w-4 h-4" />
                {todos.completed}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Pending</span>
              <span className="font-medium">{todos.pending}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Overdue</span>
              <span className="font-medium text-danger-600 flex items-center gap-1">
                <AlertCircle className="w-4 h-4" />
                {todos.overdue}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Completed (Week)</span>
              <span className="font-medium">{todos.completed_this_week}</span>
            </div>
            <div className="pt-2 border-t">
              <p className="text-xs text-gray-500 mb-2">Completion Rate</p>
              <div className="flex items-center gap-3">
                <div className="flex-1 bg-gray-200 rounded-full h-2">
                  <div
                    className={cn(
                      'h-2 rounded-full',
                      todos.completion_rate >= 80 ? 'bg-success-500' :
                      todos.completion_rate >= 50 ? 'bg-warning-500' : 'bg-danger-500'
                    )}
                    style={{ width: `${todos.completion_rate}%` }}
                  />
                </div>
                <span className="text-sm font-medium">{todos.completion_rate}%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="card">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2 mb-4">
            <Activity className="w-5 h-5 text-gray-600" />
            Recent Activity
          </h3>
          <div className="space-y-3 max-h-[300px] overflow-y-auto">
            {recent_activity.length > 0 ? (
              recent_activity.map((activity, index) => (
                <div
                  key={`${activity.type}-${activity.entity_id}-${index}`}
                  className="flex items-start gap-3 p-2 hover:bg-gray-50 rounded-lg transition-colors"
                >
                  {getActivityIcon(activity.type)}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-900 truncate">{activity.description}</p>
                    <p className="text-xs text-gray-500">
                      {formatDateTime(activity.timestamp)}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-gray-500 text-center py-4">No recent activity</p>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center text-sm text-gray-500">
        <p>Data refreshes automatically every 30 seconds when enabled</p>
      </div>
    </div>
  );
}
