/** 3D navigation icons modelled on the reference: globe, home, balloon, bell. */
type IconProps = { className?: string };

export function Globe3D({ className = "h-9 w-9" }: IconProps) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="stayly-globe" cx="30%" cy="22%" r="82%">
          <stop offset="0%" stopColor="#dcf7ff" />
          <stop offset="38%" stopColor="#74cfef" />
          <stop offset="74%" stopColor="#238fca" />
          <stop offset="100%" stopColor="#0b4c84" />
        </radialGradient>
        <linearGradient id="stayly-globe-land" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#a4ec9b" />
          <stop offset="100%" stopColor="#1e8b4d" />
        </linearGradient>
        <linearGradient id="stayly-globe-brass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#f6dda4" />
          <stop offset="45%" stopColor="#c89b4d" />
          <stop offset="100%" stopColor="#8a602a" />
        </linearGradient>
        <clipPath id="stayly-globe-clip"><circle cx="20" cy="15" r="10.5" /></clipPath>
      </defs>
      <ellipse cx="20" cy="37" rx="11" ry="1.6" fill="#6b4a1c" opacity="0.18" />
      <path d="M20 25.5v5.5" stroke="url(#stayly-globe-brass)" strokeWidth="2" />
      <path d="M11.5 33.5c2-3 15-3 17 0" fill="none" stroke="url(#stayly-globe-brass)" strokeWidth="2" strokeLinecap="round" />
      <path d="M13 34h14" stroke="url(#stayly-globe-brass)" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="20" cy="15" rx="13.5" ry="11.8" transform="rotate(-20 20 15)" fill="none" stroke="url(#stayly-globe-brass)" strokeWidth="1.5" />
      <circle cx="20" cy="15" r="10.5" fill="url(#stayly-globe)" />
      <g clipPath="url(#stayly-globe-clip)" fill="url(#stayly-globe-land)">
        <path d="M12 7c3-1.5 5.5 0 6.5 2s-1 3-2 4.5-.5 4 .5 5.5-1 3.5-3 3.5-3.5-2-4-4.5-2-4-1.5-6S9.5 8 12 7Z" />
        <path d="M24 6c2.5-.8 5 1.2 5.5 3.8s-1.2 3-3 3-2.5 1.8-2 3.5 1.2 3-1 4-4-.4-4.5-2.8.8-3 1.8-5 0-3-1.3-4.3 1.5-2.2 4.5-2.2Z" />
      </g>
      <g fill="none" stroke="#ffffff" strokeOpacity="0.75" strokeWidth="0.85">
        <ellipse cx="20" cy="15" rx="4.8" ry="10.5" />
        <path d="M9.5 15h21" />
        <path d="M11.5 9c3 2 14 2 17 0M11.5 21c3-2 14-2 17 0" />
      </g>
      <ellipse cx="16" cy="8.5" rx="3.2" ry="1.9" fill="#ffffff" opacity="0.5" transform="rotate(-35 16 8.5)" />
    </svg>
  );
}

export function House3D({ className = "h-9 w-9" }: IconProps) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="stayly-house-roof" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffc0c9" />
          <stop offset="48%" stopColor="#ff7089" />
          <stop offset="100%" stopColor="#b81248" />
        </linearGradient>
        <linearGradient id="stayly-house-wall" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#fffefa" />
          <stop offset="68%" stopColor="#ffecdc" />
          <stop offset="100%" stopColor="#d9b19c" />
        </linearGradient>
        <linearGradient id="stayly-house-pot" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e79a69" />
          <stop offset="100%" stopColor="#93502f" />
        </linearGradient>
      </defs>
      <ellipse cx="18" cy="36" rx="15" ry="2.2" fill="#6b3a2a" opacity="0.16" />
      <path d="M6 17h21v16H6z" fill="url(#stayly-house-wall)" />
      <path d="M24 17h3v16h-3z" fill="#c99b85" opacity="0.4" />
      <rect x="19" y="6" width="3.4" height="6" rx="0.4" fill="#c94c66" />
      <path d="M17 5 35 18h-4L17 10 5 18H1Z" fill="url(#stayly-house-roof)" />
      <path d="M17 5 35 18h-4L17 10Z" fill="#ffffff" opacity="0.2" />
      <rect x="14" y="22" width="6.5" height="11" rx="0.9" fill="#a55c45" />
      <circle cx="19.3" cy="27.5" r="0.8" fill="#ffe3a3" />
      <rect x="8" y="20.5" width="3.8" height="3.8" rx="0.6" fill="#8fd4f2" />
      <rect x="21" y="20.5" width="3.8" height="3.8" rx="0.6" fill="#8fd4f2" />
      <path d="M8 20.5h3.8" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="0.8" />
      <path d="M21 20.5h3.8" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="0.8" />
      <path d="M32 33c-2.5-4-1-9 1-11" fill="none" stroke="#3f8f45" strokeWidth="1.6" />
      <path d="M32.5 26c-3.2-1-4.2-4.2-3-6.5 2.2.2 4.2 2.3 4.2 5.2M33 26c2.6-2.3 4.2-1.2 4.6 1.1-2 .9-4 .8-5-1.1" fill="#59b75c" />
      <path d="M29.5 32h7l-1 4h-5Z" fill="url(#stayly-house-pot)" />
    </svg>
  );
}

export function Balloon3D({ className = "h-9 w-9" }: IconProps) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="stayly-balloon" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffb35e" />
          <stop offset="50%" stopColor="#f0475c" />
          <stop offset="100%" stopColor="#970c46" />
        </linearGradient>
        <linearGradient id="stayly-basket" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#dfa769" />
          <stop offset="100%" stopColor="#7e4c28" />
        </linearGradient>
        <clipPath id="stayly-balloon-clip">
          <path d="M20 1.5c6.8 0 11.7 5 11.7 11.8C31.7 21 23.5 26 20 29c-3.5-3-11.7-8-11.7-15.7C8.3 6.5 13.2 1.5 20 1.5Z" />
        </clipPath>
      </defs>
      <ellipse cx="20" cy="38.5" rx="7" ry="1.2" fill="#5b2b45" opacity="0.16" />
      <path d="M20 1.5c6.8 0 11.7 5 11.7 11.8C31.7 21 23.5 26 20 29c-3.5-3-11.7-8-11.7-15.7C8.3 6.5 13.2 1.5 20 1.5Z" fill="url(#stayly-balloon)" />
      <g clipPath="url(#stayly-balloon-clip)">
        <path d="M12 0h4v31h-4z" fill="#ffd06b" opacity="0.85" />
        <path d="M20 0h4v31h-4z" fill="#ffd06b" opacity="0.75" />
        <path d="M28 0h4v31h-4z" fill="#ffd06b" opacity="0.55" />
        <ellipse cx="12" cy="9" rx="4" ry="9" fill="#ffffff" opacity="0.28" />
      </g>
      <path d="m18 29 4 0-2 3.5Z" fill="#970c46" />
      <path d="M20 32.5c0 1.6-.8 2.6-1.8 3.5M20 32.5c0 1.6.8 2.6 1.8 3.5" fill="none" stroke="#7c5a43" strokeWidth="1" />
      <rect x="15.5" y="35" width="9" height="3.2" rx="0.9" fill="url(#stayly-basket)" />
    </svg>
  );
}

export function Bell3D({ className = "h-9 w-9" }: IconProps) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="stayly-bell" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="28%" stopColor="#dce3ea" />
          <stop offset="62%" stopColor="#8f9dab" />
          <stop offset="100%" stopColor="#46545f" />
        </linearGradient>
        <linearGradient id="stayly-bell-rim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f7f9fb" />
          <stop offset="100%" stopColor="#5f6d7b" />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="36" rx="12" ry="2" fill="#3b4753" opacity="0.18" />
      <rect x="8" y="33" width="24" height="2.6" rx="1.3" fill="url(#stayly-bell-rim)" />
      <path d="M20 4c-5.5 0-9 4.3-9 10v7l-3.5 6h25L29 21v-7c0-5.7-3.5-10-9-10Z" fill="url(#stayly-bell)" />
      <path d="M20 4c-2.5 0-4.5 4.5-4.5 10v13h-2V14C13.5 8.5 16.5 4 20 4Z" fill="#ffffff" opacity="0.55" />
      <path d="M27 12c1 2.4 1.5 5 1.5 8l2.5 3.5H26Z" fill="#2f3b47" opacity="0.22" />
      <rect x="9.5" y="25" width="21" height="2.8" rx="1.4" fill="url(#stayly-bell-rim)" />
      <path d="M15.5 29.5a4.5 4.5 0 0 0 9 0Z" fill="#6b7886" />
      <circle cx="20" cy="3.5" r="2.3" fill="url(#stayly-bell-rim)" />
      <circle cx="19.2" cy="2.8" r="0.8" fill="#ffffff" />
    </svg>
  );
}
