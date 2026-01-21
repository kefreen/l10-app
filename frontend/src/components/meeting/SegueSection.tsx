'use client';

import { useState } from 'react';
import type { User } from '@/types';

interface SegueSectionProps {
  users: User[];
  onSubmit: (personal: string, professional: string) => void;
  updates: Array<{
    userId: number;
    userName: string;
    personal: string;
    professional: string;
  }>;
}

export function SegueSection({ users, onSubmit, updates }: SegueSectionProps) {
  const [personal, setPersonal] = useState('');
  const [professional, setProfessional] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (personal.trim() || professional.trim()) {
      onSubmit(personal, professional);
      setPersonal('');
      setProfessional('');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-2">Segue</h3>
        <p className="text-gray-600 text-sm">
          Share one personal and one professional best from the past week.
        </p>
      </div>

      {/* Updates from other users */}
      {updates.length > 0 && (
        <div className="space-y-4">
          <h4 className="font-medium text-gray-700">Team Updates</h4>
          {updates.map((update, idx) => (
            <div key={idx} className="bg-gray-50 rounded-lg p-4">
              <p className="font-medium text-gray-900 mb-2">{update.userName}</p>
              <div className="space-y-2 text-sm">
                {update.personal && (
                  <div>
                    <span className="text-gray-500">Personal:</span>{' '}
                    <span>{update.personal}</span>
                  </div>
                )}
                {update.professional && (
                  <div>
                    <span className="text-gray-500">Professional:</span>{' '}
                    <span>{update.professional}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Input form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="personal" className="label">
            Personal Best
          </label>
          <input
            id="personal"
            type="text"
            value={personal}
            onChange={(e) => setPersonal(e.target.value)}
            className="input"
            placeholder="Something good from your personal life..."
          />
        </div>
        <div>
          <label htmlFor="professional" className="label">
            Professional Best
          </label>
          <input
            id="professional"
            type="text"
            value={professional}
            onChange={(e) => setProfessional(e.target.value)}
            className="input"
            placeholder="A work accomplishment or win..."
          />
        </div>
        <button type="submit" className="btn-primary">
          Share Update
        </button>
      </form>
    </div>
  );
}
