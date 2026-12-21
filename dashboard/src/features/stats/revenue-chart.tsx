'use client';

import { useState } from 'react';
import { formatPrice } from '@/lib/format';

interface Day {
  date: string;
  orders: number;
  revenue: number;
}

const W = 720;
const H = 220;
const PAD = { top: 12, right: 8, bottom: 26, left: 44 };

/** A "nice" top for the axis, so the ticks fall on round numbers. */
function niceMax(value: number) {
  if (value <= 0) return 1000;
  const power = 10 ** Math.floor(Math.log10(value));
  return Math.ceil(value / power) * power;
}

const shortDay = (iso: string) => {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
};

/** A bar standing on the baseline, rounded at the top only. */
function barPath(x: number, base: number, width: number, height: number) {
  const r = Math.min(4, width / 2, height);
  const top = base - height;
  return `M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + width - r} Q${x + width},${top} ${x + width},${top + r} V${base} Z`;
}

/** One bar per day. Thin bars, rounded at the top, a faint grid, and a tooltip on hover. */
export function RevenueChart({ days }: { days: Day[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...days.map((d) => d.revenue), 0));
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const slot = innerW / days.length;
  const barW = Math.max(2, Math.min(18, slot - 2));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const labelEvery = Math.ceil(days.length / 8);
  const active = hover != null ? days[hover] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Revenue per day">
        {ticks.map((tick) => {
          const y = PAD.top + innerH - (tick / max) * innerH;
          return (
            <g key={tick}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} stroke="#E5E9EA" strokeWidth={1} />
              <text x={PAD.left - 6} y={y + 3} textAnchor="end" fontSize={10} fill="#94A3B8">
                {tick >= 1000 ? `${tick / 1000}k` : tick}
              </text>
            </g>
          );
        })}
        {days.map((d, i) => {
          const h = (d.revenue / max) * innerH;
          const x = PAD.left + i * slot + (slot - barW) / 2;
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              {/* A wide invisible target, easier to hit than a thin bar. */}
              <rect x={PAD.left + i * slot} y={PAD.top} width={slot} height={innerH} fill="transparent" />
              {d.revenue > 0 && (
                <path d={barPath(x, PAD.top + innerH, barW, h)} fill="#1757DD" opacity={hover == null || hover === i ? 1 : 0.45} />
              )}
              {i % labelEvery === 0 && (
                <text x={x + barW / 2} y={H - 8} textAnchor="middle" fontSize={10} fill="#94A3B8">{shortDay(d.date)}</text>
              )}
            </g>
          );
        })}
      </svg>
      {active && (
        <div className="pointer-events-none absolute top-0 right-0 rounded-xl bg-slate-900 text-white text-xs px-3 py-2 shadow-lg">
          <p className="font-semibold">{active.date}</p>
          <p>{formatPrice(active.revenue)} · {active.orders} order{active.orders === 1 ? '' : 's'}</p>
        </div>
      )}
    </div>
  );
}
