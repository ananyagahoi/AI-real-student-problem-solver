import type { OrbState } from '../types';

interface SolveSphereOrbProps {
  state: OrbState;
  size?: 'sm' | 'md';
}

export function SolveSphereOrb({ state, size = 'md' }: SolveSphereOrbProps) {
  const dimension = size === 'sm' ? 'h-7 w-7' : 'h-9 w-9';

  const gradientColors =
    state === 'solved'
      ? 'from-emerald-400 via-teal-500 to-emerald-600'
      : state === 'thinking'
        ? 'from-indigo-400 via-sky-400 to-indigo-600'
        : 'from-indigo-500 via-indigo-400 to-blue-500';

  const haloColor =
    state === 'solved'
      ? 'bg-emerald-500/25 dark:bg-emerald-400/25'
      : state === 'thinking'
        ? 'bg-indigo-500/35 dark:bg-indigo-400/35'
        : 'bg-indigo-500/20 dark:bg-indigo-400/20';

  const coreAnimation =
    state === 'thinking' ? 'orb-thinking' : state === 'idle' ? 'orb-idle' : 'scale-100';

  const haloAnimation =
    state === 'thinking' ? 'orb-halo-thinking' : state === 'idle' ? 'orb-halo-idle' : 'scale-105 opacity-60';

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center ${dimension}`}
      aria-label={`SolveSphere status: ${state}`}
      role="img"
    >
      <span
        className={`absolute inset-0 rounded-full blur-md transition-colors duration-500 ${haloColor} ${haloAnimation}`}
      />
      <svg
        viewBox="0 0 40 40"
        className={`relative h-full w-full transition-transform duration-500 ${coreAnimation}`}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`orb-grad-${state}`} cx="35%" cy="30%" r="70%">
            <stop
              offset="0%"
              stopColor={state === 'solved' ? '#A7F3D0' : state === 'thinking' ? '#BAE6FD' : '#C7D2FE'}
            />
            <stop
              offset="55%"
              stopColor={state === 'solved' ? '#10B981' : state === 'thinking' ? '#6366F1' : '#4F46E5'}
            />
            <stop
              offset="100%"
              stopColor={state === 'solved' ? '#047857' : state === 'thinking' ? '#312E81' : '#3730A3'}
            />
          </radialGradient>
        </defs>
        <circle cx="20" cy="20" r="16" fill={`url(#orb-grad-${state})`} />
        <ellipse
          cx="15"
          cy="14"
          rx="5.5"
          ry="3.2"
          transform="rotate(-25 15 14)"
          fill="rgba(255,255,255,0.45)"
        />
        {state === 'thinking' && (
          <circle
            cx="20"
            cy="20"
            r="18"
            fill="none"
            stroke="rgba(129, 140, 248, 0.7)"
            strokeWidth="1.5"
            strokeDasharray="18 10"
          />
        )}
      </svg>
      <span className={`sr-only bg-gradient-to-br ${gradientColors}`}>{state}</span>
    </div>
  );
}
