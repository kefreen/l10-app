'use client';

import { cn } from '@/lib/utils';
import type { Rock, User } from '@/types';
import { Target, TrendingUp, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';

interface RockReviewProps {
  rocks: Rock[];
  users: User[];
  onUpdateStatus: (rockId: number, status: string) => void;
}

export function RockReview({ rocks, users, onUpdateStatus }: RockReviewProps) {
  const statusConfig = {
    on_track: { icon: TrendingUp, color: 'text-success-600', bg: 'bg-success-50', label: 'On Track' },
    at_risk: { icon: AlertTriangle, color: 'text-warning-600', bg: 'bg-warning-50', label: 'At Risk' },
    off_track: { icon: XCircle, color: 'text-danger-600', bg: 'bg-danger-50', label: 'Off Track' },
    completed: { icon: CheckCircle, color: 'text-primary-600', bg: 'bg-primary-50', label: 'Completed' },
  };

  const activeRocks = rocks.filter((r) => r.is_active && r.status !== 'dropped');
  const onTrackCount = activeRocks.filter((r) => r.status === 'on_track').length;
  const atRiskCount = activeRocks.filter((r) => r.status === 'at_risk').length;
  const offTrackCount = activeRocks.filter((r) => r.status === 'off_track').length;

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-2">Rock Review</h3>
        <p className="text-gray-600 text-sm">
          Quick status update on quarterly rocks. Report: On Track, Off Track, or At Risk.
        </p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-success-50 rounded-lg p-4 text-center">
          <p className="text-2xl font-bold text-success-600">{onTrackCount}</p>
          <p className="text-sm text-success-700">On Track</p>
        </div>
        <div className="bg-warning-50 rounded-lg p-4 text-center">
          <p className="text-2xl font-bold text-warning-600">{atRiskCount}</p>
          <p className="text-sm text-warning-700">At Risk</p>
        </div>
        <div className="bg-danger-50 rounded-lg p-4 text-center">
          <p className="text-2xl font-bold text-danger-600">{offTrackCount}</p>
          <p className="text-sm text-danger-700">Off Track</p>
        </div>
      </div>

      {/* Rocks List */}
      <div className="space-y-3">
        {activeRocks.map((rock) => {
          const owner = users.find((u) => u.id === rock.owner_id);
          const config = statusConfig[rock.status as keyof typeof statusConfig] || statusConfig.on_track;
          const StatusIcon = config.icon;

          return (
            <div
              key={rock.id}
              className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition-colors"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <Target className="w-4 h-4 text-gray-400" />
                    <h4 className="font-medium text-gray-900">{rock.title}</h4>
                  </div>
                  <p className="text-sm text-gray-500 mb-2">
                    {owner?.name || `Owner #${rock.owner_id}`} · {rock.quarter}
                  </p>

                  {/* Progress Bar */}
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={cn(
                          'h-full transition-all',
                          rock.status === 'completed' ? 'bg-primary-500' :
                          rock.status === 'on_track' ? 'bg-success-500' :
                          rock.status === 'at_risk' ? 'bg-warning-500' : 'bg-danger-500'
                        )}
                        style={{ width: `${rock.completion_percentage}%` }}
                      />
                    </div>
                    <span className="text-sm font-medium text-gray-600">
                      {rock.completion_percentage}%
                    </span>
                  </div>
                </div>

                {/* Status Selector */}
                <div className="flex gap-1">
                  {(['on_track', 'at_risk', 'off_track'] as const).map((status) => {
                    const s = statusConfig[status];
                    const Icon = s.icon;
                    const isActive = rock.status === status;

                    return (
                      <button
                        key={status}
                        onClick={() => onUpdateStatus(rock.id, status)}
                        className={cn(
                          'p-2 rounded-lg transition-colors',
                          isActive ? `${s.bg} ${s.color}` : 'hover:bg-gray-100 text-gray-400'
                        )}
                        title={s.label}
                      >
                        <Icon className="w-5 h-5" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}

        {activeRocks.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            <Target className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <p>No active rocks for this quarter.</p>
          </div>
        )}
      </div>

      {/* Off Track Warning */}
      {offTrackCount > 0 && (
        <div className="bg-danger-50 border border-danger-200 rounded-lg p-4">
          <p className="text-sm text-danger-700">
            <strong>{offTrackCount}</strong> rock{offTrackCount > 1 ? 's are' : ' is'} off track.
            Consider adding to the Issues list for IDS discussion.
          </p>
        </div>
      )}
    </div>
  );
}
