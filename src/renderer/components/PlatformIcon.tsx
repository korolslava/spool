import type { PlatformId } from '@shared/types';
import { Globe } from 'lucide-react';

export function SpoolLogo({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="spNavBg" x1="64" y1="32" x2="448" y2="480" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1B212C" />
          <stop offset="100%" stopColor="#101319" />
        </linearGradient>
        <linearGradient id="spNavAcc" x1="256" y1="168" x2="256" y2="372" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#69A2FF" />
          <stop offset="100%" stopColor="#3B7EF6" />
        </linearGradient>
      </defs>
      <rect x="20" y="20" width="472" height="472" rx="112" fill="url(#spNavBg)" />
      <rect x="24" y="24" width="464" height="464" rx="108" stroke="#2F394A" strokeWidth="10" />
      <path
        d="M 176 364 A 134 134 0 1 1 336 364"
        stroke="#F2F5F9"
        strokeWidth="38"
        strokeLinecap="round"
      />
      <path d="M 256 176 V 348" stroke="url(#spNavAcc)" strokeWidth="38" strokeLinecap="round" />
      <path
        d="M 206 302 L 256 354 L 306 302"
        stroke="url(#spNavAcc)"
        strokeWidth="38"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PlatformIcon({ platform, size = 15 }: { platform: PlatformId; size?: number }) {
  switch (platform) {
    case 'tiktok':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48Z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
          <circle cx="12" cy="12" r="4.2" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'pinterest':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12.02 2C6.49 2 2 6.49 2 12.02c0 4.24 2.64 7.86 6.36 9.32-.09-.79-.17-2.01.04-2.87.18-.78 1.18-5.01 1.18-5.01s-.3-.6-.3-1.49c0-1.4.81-2.44 1.82-2.44.86 0 1.27.64 1.27 1.41 0 .86-.55 2.15-.83 3.34-.24 1 .5 1.81 1.48 1.81 1.78 0 3.15-1.88 3.15-4.59 0-2.4-1.72-4.08-4.18-4.08-2.85 0-4.52 2.14-4.52 4.35 0 .86.33 1.79.75 2.29.08.1.09.19.07.29-.08.32-.25 1-.28 1.14-.04.19-.15.23-.34.14-1.26-.59-2.05-2.43-2.05-3.91 0-3.18 2.31-6.11 6.67-6.11 3.5 0 6.22 2.5 6.22 5.83 0 3.48-2.19 6.28-5.24 6.28-1.02 0-1.99-.53-2.32-1.16l-.63 2.4c-.23.88-.85 1.98-1.26 2.66.95.29 1.96.45 3.01.45 5.53 0 10.02-4.49 10.02-10.02C22.04 6.49 17.55 2 12.02 2Z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46a2.75 2.75 0 0 0-1.94 1.95A28.7 28.7 0 0 0 2 12a28.7 28.7 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 0 0 1.94-1.95A28.7 28.7 0 0 0 22 12a28.7 28.7 0 0 0-.42-4.81ZM10 15.2V8.8L15.5 12 10 15.2Z" />
        </svg>
      );
    case 'x':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.451-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
        </svg>
      );
    case 'reddit':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm5.8 11.4a1.5 1.5 0 0 1-.4 1c0 2.5-2.4 4.5-5.4 4.5s-5.4-2-5.4-4.5a1.5 1.5 0 0 1 .9-2.6 1.5 1.5 0 0 1 1 .4 7.3 7.3 0 0 1 3.2-.9l.7-3.3a.4.4 0 0 1 .5-.3l2.4.5a1.1 1.1 0 1 1-.1.7l-2-.4-.6 2.8a7.2 7.2 0 0 1 3.1.9 1.5 1.5 0 0 1 2.5 1.1ZM9.8 14a1 1 0 1 1 1-1 1 1 0 0 1-1 1Zm4.4 0a1 1 0 1 1 1-1 1 1 0 0 1-1 1Zm.2 2.4a3.9 3.9 0 0 1-4.8 0 .4.4 0 0 1 .5-.6 3.1 3.1 0 0 0 3.8 0 .4.4 0 0 1 .5.6Z" />
        </svg>
      );
    default:
      return <Globe size={size} aria-hidden="true" />;
  }
}
