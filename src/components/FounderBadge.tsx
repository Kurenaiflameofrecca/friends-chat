import React from 'react';
import { Crown } from 'lucide-react';

interface FounderBadgeProps {
  size?: 'xs' | 'sm';
  className?: string;
}

export function FounderBadge({ size = 'xs', className = '' }: FounderBadgeProps) {
  const sizing =
    size === 'sm'
      ? 'px-2.5 py-0.5 text-xs gap-1'
      : 'px-1.5 py-0.5 text-[10px] gap-1';

  return (
    <span
      title="Founder & Owner of FRIENDS CHAT"
      className={`inline-flex items-center rounded-full bg-gradient-to-r from-amber-500/15 to-yellow-500/20 text-amber-700 dark:text-amber-300 border border-amber-400/50 dark:border-amber-500/40 font-bold tracking-wide shrink-0 ${sizing} ${className}`}
    >
      <Crown size={size === 'sm' ? 12 : 10} className="text-amber-500 fill-amber-400/40 shrink-0" />
      <span>Founder</span>
    </span>
  );
}
