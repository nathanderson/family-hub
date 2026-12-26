import type { ReactNode } from 'react';
import type { Condition } from '../shared/api.ts';

const line = (color: string, width: number) => ({
  stroke: `var(--${color})`,
  strokeWidth: width,
  strokeLinecap: 'round' as const,
  fill: 'none',
});

function Cloud({ x = 0, y, color = 'cloud' }: { x?: number; y: number; color?: string }) {
  return (
    <g transform={`translate(${x} ${y})`} fill={`var(--${color})`}>
      <rect x="12" y="44" width="72" height="32" rx="16" />
      <circle cx="36" cy="44" r="17" />
      <circle cx="57" cy="39" r="22" />
    </g>
  );
}

const MOON = 'M56 12A37 37 0 1 0 84 62A31 31 0 0 1 56 12Z';

const drawings = {
  'clear-day': (
    <>
      <circle cx="48" cy="48" r="20" fill="var(--sun)" />
      <path
        d="M77 48H87M68.5 68.5L75.6 75.6M48 77V87M27.5 68.5L20.4 75.6M19 48H9M27.5 27.5L20.4 20.4M48 19V9M68.5 27.5L75.6 20.4"
        style={line('sun', 7)}
      />
    </>
  ),
  'clear-night': <path d={MOON} fill="var(--cloud)" />,
  'partly-day': (
    <>
      <circle cx="64" cy="32" r="16" fill="var(--sun)" />
      <path
        d="M86 32H93M79.6 47.6L84.5 52.5M48.4 16.4L43.5 11.5M64 10V3M79.6 16.4L84.5 11.5"
        style={line('sun', 6)}
      />
      <Cloud x={-4} y={8} />
    </>
  ),
  'partly-night': (
    <>
      <path d={MOON} transform="translate(34 2) scale(.62)" fill="var(--ink)" />
      <Cloud x={-4} y={12} color="ink-muted" />
    </>
  ),
  cloudy: <Cloud y={-2} />,
  fog: (
    <>
      <Cloud y={-14} />
      <path d="M20 74H76M30 88H66" style={line('cloud', 7)} />
    </>
  ),
  rain: (
    <>
      <Cloud y={-10} />
      <path d="M32 78L27 90M50 78L45 90M68 78L63 90" style={line('rain', 7)} />
    </>
  ),
  sleet: (
    <>
      <Cloud y={-10} />
      <path d="M32 78L27 90M68 78L63 90" style={line('rain', 7)} />
      <circle cx="48" cy="84" r="5" fill="var(--rain)" />
    </>
  ),
  snow: (
    <>
      <Cloud y={-10} />
      <g fill="var(--rain)">
        <circle cx="30" cy="78" r="5" />
        <circle cx="48" cy="86" r="5" />
        <circle cx="66" cy="78" r="5" />
      </g>
    </>
  ),
  storm: (
    <>
      <Cloud y={-12} />
      <path d="M50 56L34 78H46L42 94L62 70H50L56 56Z" fill="var(--sun)" />
    </>
  ),
  unknown: <Cloud y={-2} color="ink-muted" />,
} satisfies Record<string, ReactNode>;

function drawingFor(condition: Condition, isDay: boolean): keyof typeof drawings {
  if (condition === 'clear' || condition === 'partly') {
    return `${condition}-${isDay ? 'day' : 'night'}`;
  }
  return condition;
}

interface Props {
  condition: Condition;
  isDay?: boolean;
  size: 'icon-sm' | 'icon-day' | 'icon-md' | 'icon-weather';
  /** Read out by screen readers. Leave out when the same words are beside the icon. */
  label?: string;
}

export function WeatherIcon({ condition, isDay = true, size, label }: Props) {
  const drawing = drawingFor(condition, isDay);
  return (
    <svg
      viewBox="0 0 96 96"
      data-icon={drawing}
      style={{ width: `var(--${size})`, height: `var(--${size})`, flexShrink: 0 }}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {drawings[drawing]}
    </svg>
  );
}
