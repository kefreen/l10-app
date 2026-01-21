'use client';

import { useState } from 'react';
import { Star, MessageSquare, CheckCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ConcludeSectionProps {
  todos: Array<{ description: string; assignee: string }>;
  onRating: (rating: number) => void;
  onComplete: () => void;
  ratings: Array<{ userId: number; userName: string; rating: number }>;
}

export function ConcludeSection({
  todos,
  onRating,
  onComplete,
  ratings,
}: ConcludeSectionProps) {
  const [myRating, setMyRating] = useState<number | null>(null);
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);

  const averageRating =
    ratings.length > 0
      ? ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length
      : null;

  const handleRating = (rating: number) => {
    setMyRating(rating);
    onRating(rating);
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-2">Conclude</h3>
        <p className="text-gray-600 text-sm">
          Recap to-dos, share any cascading messages, and rate the meeting.
        </p>
      </div>

      {/* Todo Recap */}
      <div className="card">
        <h4 className="font-medium mb-4 flex items-center gap-2">
          <CheckCircle className="w-5 h-5 text-primary-600" />
          To-Dos Created This Meeting
        </h4>
        {todos.length > 0 ? (
          <ul className="space-y-2">
            {todos.map((todo, idx) => (
              <li key={idx} className="flex items-start gap-2 text-sm">
                <span className="text-primary-600">•</span>
                <span>
                  <strong>{todo.assignee}:</strong> {todo.description}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-gray-500 text-sm">No to-dos created this meeting.</p>
        )}
      </div>

      {/* Cascading Messages */}
      <div className="card">
        <h4 className="font-medium mb-4 flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-primary-600" />
          Cascading Messages
        </h4>
        <p className="text-sm text-gray-600 mb-3">
          Any messages that need to be shared with the broader team?
        </p>
        <textarea
          className="input h-20"
          placeholder="Enter messages to cascade to your teams..."
        />
      </div>

      {/* Meeting Rating */}
      <div className="card">
        <h4 className="font-medium mb-4">Rate This Meeting (1-10)</h4>
        <div className="flex items-center gap-1 mb-4">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((rating) => (
            <button
              key={rating}
              onClick={() => handleRating(rating)}
              onMouseEnter={() => setHoveredRating(rating)}
              onMouseLeave={() => setHoveredRating(null)}
              className={cn(
                'w-10 h-10 rounded-lg font-medium transition-colors',
                (hoveredRating !== null ? rating <= hoveredRating : rating <= (myRating || 0))
                  ? 'bg-primary-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              )}
            >
              {rating}
            </button>
          ))}
        </div>

        {/* Ratings from others */}
        {ratings.length > 0 && (
          <div className="border-t pt-4 mt-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-gray-600">Team Ratings</span>
              {averageRating && (
                <span className="flex items-center gap-1 font-medium">
                  <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                  {averageRating.toFixed(1)} average
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {ratings.map((r, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 rounded text-sm"
                >
                  {r.userName}: {r.rating}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Complete Meeting */}
      <button onClick={onComplete} className="btn-primary w-full btn-lg">
        Complete Meeting
      </button>
    </div>
  );
}
