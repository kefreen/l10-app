'use client';

import { useEffect, useState, useCallback } from 'react';
import { cn, formatDuration, getSectionName, getSectionDuration } from '@/lib/utils';
import { Play, Pause, SkipForward, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { SectionType } from '@/types';

interface MeetingTimerProps {
  section: SectionType;
  isRunning: boolean;
  onStart: () => void;
  onPause: () => void;
  onSkip: () => void;
  onTimeUp?: () => void;
  startTime?: number; // Unix timestamp when section started
}

export function MeetingTimer({
  section,
  isRunning,
  onStart,
  onPause,
  onSkip,
  onTimeUp,
  startTime,
}: MeetingTimerProps) {
  const durationMinutes = getSectionDuration(section);
  const totalSeconds = durationMinutes * 60;

  const [remainingSeconds, setRemainingSeconds] = useState(totalSeconds);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [hasNotified, setHasNotified] = useState(false);

  // Calculate remaining time based on start time
  const calculateRemaining = useCallback(() => {
    if (startTime) {
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      return Math.max(0, totalSeconds - elapsed);
    }
    return totalSeconds;
  }, [startTime, totalSeconds]);

  // Reset timer when section changes
  useEffect(() => {
    setRemainingSeconds(calculateRemaining());
    setHasNotified(false);
  }, [section, calculateRemaining]);

  // Timer countdown
  useEffect(() => {
    if (!isRunning) return;

    const interval = setInterval(() => {
      const newRemaining = calculateRemaining();
      setRemainingSeconds(newRemaining);

      // Play sound and notify when time is up
      if (newRemaining <= 0 && !hasNotified) {
        setHasNotified(true);
        if (soundEnabled && typeof window !== 'undefined') {
          // Simple beep using Web Audio API
          try {
            const audioContext = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            oscillator.frequency.value = 800;
            oscillator.type = 'sine';
            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.5);
          } catch {
            // Audio not supported
          }
        }
        onTimeUp?.();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning, calculateRemaining, soundEnabled, hasNotified, onTimeUp]);

  const progress = 1 - remainingSeconds / totalSeconds;
  const progressPercent = Math.min(100, Math.max(0, progress * 100));
  const isWarning = remainingSeconds <= 60 && remainingSeconds > 0;
  const isOvertime = remainingSeconds <= 0;

  // Format time for display
  const displayTime = isOvertime
    ? `-${formatDuration(Math.abs(remainingSeconds))}`
    : formatDuration(remainingSeconds);

  return (
    <div className="card bg-gradient-to-br from-gray-50 to-white">
      {/* Section Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <p className="text-sm text-gray-500 uppercase tracking-wide font-medium">
            Current Section
          </p>
          <h3 className="text-2xl font-bold text-gray-900">{getSectionName(section)}</h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
            title={soundEnabled ? 'Mute notifications' : 'Enable notifications'}
          >
            {soundEnabled ? (
              <Volume2 className="w-5 h-5 text-gray-400" />
            ) : (
              <VolumeX className="w-5 h-5 text-gray-400" />
            )}
          </button>
        </div>
      </div>

      {/* Timer Display */}
      <div className="text-center mb-6">
        <div
          className={cn(
            'text-6xl font-mono font-bold tracking-tight transition-colors',
            isOvertime && 'text-danger-600 animate-pulse',
            isWarning && !isOvertime && 'text-warning-600',
            !isWarning && !isOvertime && 'text-gray-900'
          )}
        >
          {displayTime}
        </div>
        <p className="text-sm text-gray-500 mt-2">
          {isOvertime
            ? 'Time exceeded!'
            : isWarning
            ? 'Less than 1 minute remaining'
            : `${durationMinutes} minutes allocated`}
        </p>
      </div>

      {/* Progress Bar */}
      <div className="h-3 bg-gray-200 rounded-full overflow-hidden mb-6">
        <div
          className={cn(
            'h-full transition-all duration-1000',
            isOvertime && 'bg-danger-500',
            isWarning && !isOvertime && 'bg-warning-500',
            !isWarning && !isOvertime && 'bg-primary-500'
          )}
          style={{ width: `${Math.min(progressPercent, 100)}%` }}
        />
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-3">
        {!isRunning ? (
          <button
            onClick={onStart}
            className="btn-primary flex items-center gap-2 px-6 py-3"
          >
            <Play className="w-5 h-5" />
            Start Timer
          </button>
        ) : (
          <button
            onClick={onPause}
            className="btn-secondary flex items-center gap-2 px-6 py-3"
          >
            <Pause className="w-5 h-5" />
            Pause
          </button>
        )}

        <button
          onClick={onSkip}
          className={cn(
            'flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-colors',
            isOvertime
              ? 'bg-primary-600 text-white hover:bg-primary-700'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          )}
        >
          <SkipForward className="w-5 h-5" />
          Next Section
        </button>
      </div>

      {/* Section Duration Info */}
      <div className="mt-6 pt-4 border-t border-gray-100">
        <div className="flex items-center justify-between text-sm text-gray-500">
          <span>Duration: {durationMinutes} min</span>
          <span>
            {progressPercent.toFixed(0)}% complete
          </span>
        </div>
      </div>
    </div>
  );
}
