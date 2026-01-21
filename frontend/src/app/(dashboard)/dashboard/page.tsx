'use client';

import Link from 'next/link';
import {
  Calendar,
  CheckCircle,
  AlertTriangle,
  Target,
  ArrowRight,
} from 'lucide-react';

export default function DashboardPage() {
  // Mock data - in real app, this would come from API
  const stats = [
    {
      name: 'Upcoming Meetings',
      value: '2',
      icon: Calendar,
      color: 'bg-primary-100 text-primary-600',
    },
    {
      name: 'Open Issues',
      value: '8',
      icon: AlertTriangle,
      color: 'bg-warning-50 text-warning-600',
    },
    {
      name: 'Pending To-Dos',
      value: '12',
      icon: CheckCircle,
      color: 'bg-success-50 text-success-600',
    },
    {
      name: 'Active Rocks',
      value: '5',
      icon: Target,
      color: 'bg-primary-100 text-primary-600',
    },
  ];

  const nextMeeting = {
    date: 'Monday, Jan 22, 2024',
    time: '9:00 AM',
    team: 'Leadership Team',
  };

  const recentTodos = [
    { id: 1, description: 'Review Q1 marketing budget', assignee: 'John', dueDate: 'Jan 23', done: false },
    { id: 2, description: 'Finalize hiring plan', assignee: 'Sarah', dueDate: 'Jan 24', done: false },
    { id: 3, description: 'Update sales forecast', assignee: 'Mike', dueDate: 'Jan 25', done: true },
  ];

  const priorityIssues = [
    { id: 1, title: 'Customer churn increasing in Q4', priority: 'high' },
    { id: 2, title: 'Engineering velocity below target', priority: 'high' },
    { id: 3, title: 'Need to hire 2 more sales reps', priority: 'medium' },
  ];

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600">Welcome back! Here's what's happening with your team.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {stats.map((stat) => (
          <div key={stat.name} className="card">
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${stat.color}`}>
                <stat.icon className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm text-gray-600">{stat.name}</p>
                <p className="text-2xl font-bold">{stat.value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Next Meeting */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Next L10 Meeting</h2>
            <Link href="/meetings" className="text-sm text-primary-600 hover:text-primary-700">
              View all
            </Link>
          </div>
          <div className="bg-primary-50 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-primary-900">{nextMeeting.team}</p>
                <p className="text-sm text-primary-700">
                  {nextMeeting.date} at {nextMeeting.time}
                </p>
              </div>
              <Link href="/meetings/new" className="btn-primary btn-sm">
                Start Meeting
              </Link>
            </div>
          </div>
        </div>

        {/* Priority Issues */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Priority Issues</h2>
            <Link href="/issues" className="text-sm text-primary-600 hover:text-primary-700">
              View all
            </Link>
          </div>
          <div className="space-y-3">
            {priorityIssues.map((issue) => (
              <div
                key={issue.id}
                className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
              >
                <span className="text-sm">{issue.title}</span>
                <span
                  className={`badge ${
                    issue.priority === 'high'
                      ? 'bg-danger-50 text-danger-600'
                      : 'bg-warning-50 text-warning-600'
                  }`}
                >
                  {issue.priority}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent To-Dos */}
        <div className="card lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Recent To-Dos</h2>
            <Link href="/todos" className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1">
              View all <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">To-Do</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">Assignee</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">Due Date</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentTodos.map((todo) => (
                  <tr key={todo.id} className="border-b border-gray-100 last:border-0">
                    <td className="py-3 px-4 text-sm">{todo.description}</td>
                    <td className="py-3 px-4 text-sm text-gray-600">{todo.assignee}</td>
                    <td className="py-3 px-4 text-sm text-gray-600">{todo.dueDate}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`badge ${
                          todo.done ? 'bg-success-50 text-success-600' : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {todo.done ? 'Done' : 'Pending'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
