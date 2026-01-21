'use client';

import { cn } from '@/lib/utils';
import type { User } from '@/types';
import { Users, UserCheck, UserX, Crown } from 'lucide-react';

interface ParticipantsListProps {
  users: User[];
  presentIds: number[];
  currentUserId: number;
  onTogglePresence: (userId: number) => void;
  facilitatorId?: number;
}

export function ParticipantsList({
  users,
  presentIds,
  currentUserId,
  onTogglePresence,
  facilitatorId,
}: ParticipantsListProps) {
  const presentCount = presentIds.length;
  const totalCount = users.length;

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-gray-400" />
          <h4 className="font-medium text-gray-900">Participants</h4>
        </div>
        <span className="text-sm text-gray-500">
          {presentCount}/{totalCount} present
        </span>
      </div>

      <div className="space-y-2">
        {users.map((user) => {
          const isPresent = presentIds.includes(user.id);
          const isCurrentUser = user.id === currentUserId;
          const isFacilitator = user.id === facilitatorId;

          return (
            <div
              key={user.id}
              className={cn(
                'flex items-center justify-between p-2 rounded-lg transition-colors',
                isPresent ? 'bg-success-50' : 'bg-gray-50'
              )}
            >
              <div className="flex items-center gap-3">
                {/* Avatar */}
                <div
                  className={cn(
                    'w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium',
                    isPresent
                      ? 'bg-success-500 text-white'
                      : 'bg-gray-300 text-gray-600'
                  )}
                >
                  {user.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .toUpperCase()
                    .slice(0, 2)}
                </div>

                {/* Name and Role */}
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'font-medium',
                        isPresent ? 'text-gray-900' : 'text-gray-500'
                      )}
                    >
                      {user.name}
                      {isCurrentUser && ' (You)'}
                    </span>
                    {isFacilitator && (
                      <span className="flex items-center gap-1 text-xs text-warning-600 bg-warning-50 px-2 py-0.5 rounded-full">
                        <Crown className="w-3 h-3" />
                        Facilitator
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-gray-500">{user.role}</span>
                </div>
              </div>

              {/* Presence Toggle */}
              <button
                onClick={() => onTogglePresence(user.id)}
                className={cn(
                  'p-1.5 rounded-lg transition-colors',
                  isPresent
                    ? 'text-success-600 hover:bg-success-100'
                    : 'text-gray-400 hover:bg-gray-200'
                )}
                title={isPresent ? 'Mark as absent' : 'Mark as present'}
              >
                {isPresent ? (
                  <UserCheck className="w-5 h-5" />
                ) : (
                  <UserX className="w-5 h-5" />
                )}
              </button>
            </div>
          );
        })}
      </div>

      {presentCount < totalCount && (
        <p className="text-xs text-gray-500 mt-3 text-center">
          {totalCount - presentCount} team member{totalCount - presentCount > 1 ? 's' : ''} not present
        </p>
      )}
    </div>
  );
}
