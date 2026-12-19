import React from 'react';
import { User } from 'lucide-react';

interface AvatarProps {
  src?: string | null;
  alt?: string;
  className?: string;
  iconSize?: number;
}

export function Avatar({ src, alt = '', className = 'w-10 h-10 rounded-full', iconSize }: AvatarProps) {
  if (src && src.trim().length > 0) {
    return <img src={src} alt={alt} className={`${className} object-cover`} />;
  }

  return (
    <div
      role="img"
      aria-label={alt || 'No profile photo'}
      className={`${className} bg-gray-200 dark:bg-gray-700 text-gray-400 dark:text-gray-500 flex items-center justify-center shrink-0 overflow-hidden`}
    >
      <User size={iconSize || 20} className="w-[56%] h-[56%]" strokeWidth={1.9} />
    </div>
  );
}
