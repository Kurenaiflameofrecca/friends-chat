import React, { useId } from 'react';
import { ReactionType } from '../types';

interface ReactionIconProps {
  type: ReactionType;
  size?: number;
  className?: string;
}

export function ReactionIcon({ type, size = 24, className = '' }: ReactionIconProps) {
  const uid = useId().replace(/:/g, '');

  switch (type) {
    case 'like':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`like_bg_${uid}`} x1="6" y1="3" x2="30" y2="33" gradientUnits="userSpaceOnUse">
              <stop stopColor="#3B9EFF" />
              <stop offset="1" stopColor="#0E63E5" />
            </linearGradient>
          </defs>
          <circle cx="18" cy="18" r="17" fill={`url(#like_bg_${uid})`} />
          <path
            d="M11 16.5C10.17 16.5 9.5 17.17 9.5 18V25C9.5 25.83 10.17 26.5 11 26.5H13.2C13.64 26.5 14 26.14 14 25.7V17.3C14 16.86 13.64 16.5 13.2 16.5H11Z"
            fill="white"
          />
          <path
            d="M16.2 26.5H23.6C24.75 26.5 25.73 25.67 25.92 24.54L26.89 18.8C27.14 17.32 26 15.97 24.5 15.97H21.15L21.92 12.18C22.18 10.89 21.38 9.61 20.12 9.29C19.52 9.14 18.9 9.46 18.67 10.03L16 16.6V26.3C16 26.41 16.09 26.5 16.2 26.5Z"
            fill="white"
          />
        </svg>
      );

    case 'love':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`love_bg_${uid}`} x1="6" y1="2" x2="30" y2="34" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FF6B8A" />
              <stop offset="1" stopColor="#E11D48" />
            </linearGradient>
          </defs>
          <circle cx="18" cy="18" r="17" fill={`url(#love_bg_${uid})`} />
          <path
            d="M18 26.6C17.65 26.6 17.31 26.47 17.05 26.22C12.75 22.17 9.5 19.12 9.5 15.22C9.5 12.42 11.71 10.25 14.42 10.25C15.95 10.25 17.4 10.97 18 12.12C18.6 10.97 20.05 10.25 21.58 10.25C24.29 10.25 26.5 12.42 26.5 15.22C26.5 19.12 23.25 22.17 18.95 26.22C18.69 26.47 18.35 26.6 18 26.6Z"
            fill="white"
          />
        </svg>
      );

    case 'haha':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={`haha_bg_${uid}`} cx="50%" cy="32%" r="70%">
              <stop stopColor="#FFE680" />
              <stop offset="0.7" stopColor="#FFC83D" />
              <stop offset="1" stopColor="#F59E0B" />
            </radialGradient>
          </defs>
          <circle cx="18" cy="18" r="17" fill={`url(#haha_bg_${uid})`} />
          {/* Laughing chevron eyes */}
          <path d="M9.5 12.2L14 14.3L9.5 16.4" stroke="#4B2E1E" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M26.5 12.2L22 14.3L26.5 16.4" stroke="#4B2E1E" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          {/* Open laughing mouth */}
          <path d="M9.5 19.2C9.5 18.5 10.1 18 10.8 18H25.2C25.9 18 26.5 18.5 26.5 19.2C26.5 24.4 22.7 28.2 18 28.2C13.3 28.2 9.5 24.4 9.5 19.2Z" fill="#4B2E1E" />
          {/* Pink tongue */}
          <path d="M12.8 25.1C13.8 23.4 15.8 22.5 18 22.5C20.2 22.5 22.2 23.4 23.2 25.1C21.8 26.9 20 27.9 18 27.9C16 27.9 14.2 26.9 12.8 25.1Z" fill="#F4667B" />
          {/* Joy tears */}
          <path d="M7.2 16.5C5.2 17.5 3.6 19.8 4.4 21.5C5.1 22.9 7.2 22.3 8 20.5C8.5 19.3 8.1 17.6 7.2 16.5Z" fill="#38BDF8" />
          <path d="M28.8 16.5C30.8 17.5 32.4 19.8 31.6 21.5C30.9 22.9 28.8 22.3 28 20.5C27.5 19.3 27.9 17.6 28.8 16.5Z" fill="#38BDF8" />
        </svg>
      );

    case 'wow':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={`wow_bg_${uid}`} cx="50%" cy="32%" r="70%">
              <stop stopColor="#FFE680" />
              <stop offset="0.7" stopColor="#FFC83D" />
              <stop offset="1" stopColor="#F59E0B" />
            </radialGradient>
          </defs>
          <circle cx="18" cy="18" r="17" fill={`url(#wow_bg_${uid})`} />
          {/* Raised eyebrows */}
          <path d="M9.5 10.6C10.9 9 13.1 8.8 14.6 9.8" stroke="#4B2E1E" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M26.5 10.6C25.1 9 22.9 8.8 21.4 9.8" stroke="#4B2E1E" strokeWidth="2.1" strokeLinecap="round" />
          {/* Wide eyes */}
          <ellipse cx="12.5" cy="15" rx="2.2" ry="2.8" fill="#4B2E1E" />
          <ellipse cx="23.5" cy="15" rx="2.2" ry="2.8" fill="#4B2E1E" />
          <circle cx="11.9" cy="14" r="0.8" fill="white" fillOpacity="0.8" />
          <circle cx="22.9" cy="14" r="0.8" fill="white" fillOpacity="0.8" />
          {/* Round O mouth */}
          <ellipse cx="18" cy="24.2" rx="4.2" ry="5.2" fill="#4B2E1E" />
        </svg>
      );

    case 'sad':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={`sad_bg_${uid}`} cx="50%" cy="32%" r="70%">
              <stop stopColor="#FFE680" />
              <stop offset="0.72" stopColor="#FFC83D" />
              <stop offset="1" stopColor="#F59E0B" />
            </radialGradient>
          </defs>
          <circle cx="18" cy="18" r="17" fill={`url(#sad_bg_${uid})`} />
          {/* Worried eyebrows */}
          <path d="M9.5 13.8C11 13.3 12.6 12.1 13.8 10.8" stroke="#4B2E1E" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M26.5 13.8C25 13.3 23.4 12.1 22.2 10.8" stroke="#4B2E1E" strokeWidth="2.1" strokeLinecap="round" />
          {/* Soft eyes */}
          <ellipse cx="12.5" cy="17.5" rx="2.1" ry="2.4" fill="#4B2E1E" />
          <ellipse cx="23.5" cy="17.5" rx="2.1" ry="2.4" fill="#4B2E1E" />
          {/* Sad frown */}
          <path d="M12.5 26.2C14 23.8 15.9 22.8 18 22.8C20.1 22.8 22 23.8 23.5 26.2" stroke="#4B2E1E" strokeWidth="2.3" strokeLinecap="round" />
          {/* Tear drop */}
          <path d="M26.8 19.6C26.8 19.6 30 23.6 30 25.8C30 27.6 28.6 29 26.8 29C25 29 23.6 27.6 23.6 25.8C23.6 23.6 26.8 19.6 26.8 19.6Z" fill="#38BDF8" />
          <circle cx="25.8" cy="25.4" r="0.9" fill="white" fillOpacity="0.8" />
        </svg>
      );

    case 'angry':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`angry_bg_${uid}`} x1="18" y1="1" x2="18" y2="35" gradientUnits="userSpaceOnUse">
              <stop stopColor="#E11D48" />
              <stop offset="0.52" stopColor="#F97316" />
              <stop offset="1" stopColor="#FACC15" />
            </linearGradient>
          </defs>
          <circle cx="18" cy="18" r="17" fill={`url(#angry_bg_${uid})`} />
          {/* Furrowed brows */}
          <path d="M9 14.5L15.3 17.5" stroke="#4B1D0E" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M27 14.5L20.7 17.5" stroke="#4B1D0E" strokeWidth="2.5" strokeLinecap="round" />
          {/* Eyes */}
          <ellipse cx="12.6" cy="20" rx="2.1" ry="2.2" fill="#4B1D0E" />
          <ellipse cx="23.4" cy="20" rx="2.1" ry="2.2" fill="#4B1D0E" />
          {/* Tense grimace */}
          <path d="M12.2 26.6C13.8 25.1 15.8 24.4 18 24.4C20.2 24.4 22.2 25.1 23.8 26.6" stroke="#4B1D0E" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
  }
}
