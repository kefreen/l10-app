'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';
import type { Headline, User, HeadlineType } from '@/types';
import { Megaphone, ThumbsUp, ThumbsDown, Info, Bell, Plus } from 'lucide-react';

interface HeadlinesSectionProps {
  headlines: Headline[];
  users: User[];
  currentUserId: number;
  onAdd: (type: HeadlineType, content: string) => void;
}

const headlineTypes: { type: HeadlineType; label: string; icon: React.ElementType; color: string }[] = [
  { type: 'good_news', label: 'Good News', icon: ThumbsUp, color: 'text-success-600 bg-success-50' },
  { type: 'bad_news', label: 'Bad News', icon: ThumbsDown, color: 'text-danger-600 bg-danger-50' },
  { type: 'update', label: 'Update', icon: Info, color: 'text-primary-600 bg-primary-50' },
  { type: 'fyi', label: 'FYI', icon: Bell, color: 'text-warning-600 bg-warning-50' },
];

export function HeadlinesSection({
  headlines,
  users,
  currentUserId,
  onAdd,
}: HeadlinesSectionProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newType, setNewType] = useState<HeadlineType>('good_news');
  const [newContent, setNewContent] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newContent.trim()) {
      onAdd(newType, newContent.trim());
      setNewContent('');
      setShowAddForm(false);
    }
  };

  const getTypeConfig = (type: HeadlineType) => {
    return headlineTypes.find((t) => t.type === type) || headlineTypes[0];
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-2">Headlines</h3>
        <p className="text-gray-600 text-sm">
          Share customer and employee news. Good news, bad news, updates, and FYIs.
        </p>
      </div>

      {/* Quick Add Buttons */}
      <div className="flex flex-wrap gap-2">
        {headlineTypes.map((ht) => (
          <button
            key={ht.type}
            onClick={() => {
              setNewType(ht.type);
              setShowAddForm(true);
            }}
            className={cn(
              'flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
              ht.color,
              'hover:opacity-80'
            )}
          >
            <ht.icon className="w-4 h-4" />
            {ht.label}
          </button>
        ))}
      </div>

      {/* Add Form */}
      {showAddForm && (
        <form onSubmit={handleSubmit} className="bg-gray-50 rounded-lg p-4 space-y-4">
          <div className="flex gap-2">
            {headlineTypes.map((ht) => (
              <button
                key={ht.type}
                type="button"
                onClick={() => setNewType(ht.type)}
                className={cn(
                  'flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm transition-colors',
                  newType === ht.type
                    ? ht.color
                    : 'bg-white text-gray-600 hover:bg-gray-100'
                )}
              >
                <ht.icon className="w-4 h-4" />
                {ht.label}
              </button>
            ))}
          </div>
          <textarea
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            className="input h-24"
            placeholder="What's the headline?"
            autoFocus
          />
          <div className="flex gap-2">
            <button type="submit" className="btn-primary btn-sm">
              Share Headline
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

      {/* Headlines List */}
      <div className="space-y-3">
        {headlines.length > 0 ? (
          headlines.map((headline) => {
            const config = getTypeConfig(headline.type as HeadlineType);
            const Icon = config.icon;
            const user = users.find((u) => u.id === headline.user_id);

            return (
              <div
                key={headline.id}
                className="flex items-start gap-3 p-4 bg-white border border-gray-200 rounded-lg"
              >
                <div className={cn('p-2 rounded-lg', config.color)}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <p className="text-gray-900">{headline.content}</p>
                  <p className="text-sm text-gray-500 mt-1">
                    {user?.name || `User #${headline.user_id}`}
                  </p>
                </div>
              </div>
            );
          })
        ) : (
          <div className="text-center py-8 text-gray-500">
            <Megaphone className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <p>No headlines shared yet.</p>
            <button
              onClick={() => setShowAddForm(true)}
              className="text-primary-600 hover:text-primary-700 mt-2"
            >
              Share the first headline
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
