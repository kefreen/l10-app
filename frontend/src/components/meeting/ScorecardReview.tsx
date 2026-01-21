'use client';

import { cn, getStatusColor } from '@/lib/utils';
import type { Scorecard, ScorecardEntry } from '@/types';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface ScorecardReviewProps {
  scorecards: Scorecard[];
  onUpdate: (scorecardId: number, value: number) => void;
}

export function ScorecardReview({ scorecards, onUpdate }: ScorecardReviewProps) {
  const getTrend = (entries: ScorecardEntry[]) => {
    if (entries.length < 2) return 'stable';
    const recent = entries.slice(0, 3);
    const onTrackCount = recent.filter((e) => e.is_on_track).length;
    if (onTrackCount >= 2) return 'up';
    if (onTrackCount <= 1) return 'down';
    return 'stable';
  };

  const TrendIcon = ({ trend }: { trend: string }) => {
    switch (trend) {
      case 'up':
        return <TrendingUp className="w-4 h-4 text-success-600" />;
      case 'down':
        return <TrendingDown className="w-4 h-4 text-danger-600" />;
      default:
        return <Minus className="w-4 h-4 text-gray-400" />;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-2">Scorecard Review</h3>
        <p className="text-gray-600 text-sm">
          Review weekly metrics. Report numbers quickly - focus on off-track items.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200">
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">
                Metric
              </th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">
                Owner
              </th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">
                Target
              </th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">
                This Week
              </th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">
                Trend
              </th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-600">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {scorecards.map((scorecard) => {
              const latestEntry = scorecard.entries[0];
              const trend = getTrend(scorecard.entries);
              const isOnTrack = latestEntry?.is_on_track ?? true;

              return (
                <tr
                  key={scorecard.id}
                  className="border-b border-gray-100 last:border-0"
                >
                  <td className="py-3 px-4">
                    <span className="font-medium">{scorecard.name}</span>
                  </td>
                  <td className="py-3 px-4 text-sm text-gray-600">
                    Owner #{scorecard.owner_id}
                  </td>
                  <td className="py-3 px-4 text-sm">
                    {scorecard.target}
                    {scorecard.unit}
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="number"
                      defaultValue={latestEntry?.value}
                      onChange={(e) =>
                        onUpdate(scorecard.id, parseFloat(e.target.value))
                      }
                      className="input w-24"
                      step="0.1"
                    />
                  </td>
                  <td className="py-3 px-4">
                    <TrendIcon trend={trend} />
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={cn(
                        'badge',
                        isOnTrack
                          ? 'bg-success-50 text-success-600'
                          : 'bg-danger-50 text-danger-600'
                      )}
                    >
                      {isOnTrack ? 'On Track' : 'Off Track'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {scorecards.filter((s) => !s.entries[0]?.is_on_track).length > 0 && (
        <div className="bg-warning-50 border border-warning-200 rounded-lg p-4">
          <p className="text-sm text-warning-800">
            <strong>
              {scorecards.filter((s) => !s.entries[0]?.is_on_track).length}
            </strong>{' '}
            metrics are off track this week. Consider dropping them into the
            Issues list if they need discussion.
          </p>
        </div>
      )}
    </div>
  );
}
