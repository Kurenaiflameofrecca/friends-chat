import React from 'react';
import { BarChart3, Check } from 'lucide-react';
import { Post } from '../types';

interface PollCardProps {
  poll: NonNullable<Post['poll']>;
  currentUserId: string;
  onVote: (optionIndex: number) => void;
}

export function PollCard({ poll, currentUserId, onVote }: PollCardProps) {
  const totalVotes = poll.options.reduce((sum, opt) => sum + opt.votes.length, 0);
  const userVotedIndex = poll.options.findIndex((opt) => opt.votes.includes(currentUserId));

  return (
    <div className="mx-4 mt-2 mb-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <BarChart3 size={16} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100 leading-snug">
            {poll.question}
          </h4>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap shrink-0">
          {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
        </span>
      </div>

      <div className="space-y-2">
        {poll.options.map((opt, idx) => {
          const isSelected = userVotedIndex === idx;
          const pct = totalVotes > 0 ? Math.round((opt.votes.length / totalVotes) * 100) : 0;

          return (
            <button
              key={idx}
              type="button"
              onClick={() => onVote(idx)}
              className={`relative w-full text-left rounded-lg border overflow-hidden transition-all cursor-pointer ${
                isSelected
                  ? 'border-blue-600 dark:border-blue-500 bg-white dark:bg-slate-900 shadow-2xs'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 hover:border-blue-400 dark:hover:border-blue-600'
              }`}
            >
              <div
                className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                  isSelected
                    ? 'bg-blue-600/15 dark:bg-blue-500/25'
                    : 'bg-slate-200/60 dark:bg-slate-700/50'
                }`}
                style={{ width: `${pct}%` }}
              />
              <div className="relative z-10 flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                <span className="flex items-center gap-2 min-w-0 font-medium text-slate-800 dark:text-slate-100">
                  {isSelected && (
                    <span className="w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                      <Check size={11} strokeWidth={3} />
                    </span>
                  )}
                  <span className="truncate">{opt.text}</span>
                </span>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                  {pct}%
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
