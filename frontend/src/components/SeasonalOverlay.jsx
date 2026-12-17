import React from 'react';
import { Snowflake } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

const SNOWFLAKES = [
  { left: '4%', delay: '0s', duration: '11s', size: 12, opacity: 'opacity-45' },
  { left: '13%', delay: '3s', duration: '14s', size: 10, opacity: 'opacity-35' },
  { left: '24%', delay: '1.5s', duration: '12s', size: 14, opacity: 'opacity-40' },
  { left: '36%', delay: '4.5s', duration: '15s', size: 11, opacity: 'opacity-30' },
  { left: '48%', delay: '2s', duration: '13s', size: 13, opacity: 'opacity-40' },
  { left: '61%', delay: '5s', duration: '12s', size: 10, opacity: 'opacity-35' },
  { left: '72%', delay: '0.8s', duration: '14s', size: 14, opacity: 'opacity-40' },
  { left: '83%', delay: '3.6s', duration: '11s', size: 11, opacity: 'opacity-35' },
  { left: '93%', delay: '1.8s', duration: '13s', size: 12, opacity: 'opacity-45' }
];

export default function SeasonalOverlay() {
  const { seasonalTheme } = useTheme();

  if (!seasonalTheme?.showSnow) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-20 no-print"
    >
      {SNOWFLAKES.map((flake, idx) => (
        <div
          key={idx}
          className={`seasonal-snowflake absolute -top-6 text-sky-400/80 ${flake.opacity}`}
          style={{
            left: flake.left,
            animationDelay: flake.delay,
            animationDuration: flake.duration
          }}
        >
          <Snowflake style={{ width: flake.size, height: flake.size }} />
        </div>
      ))}
    </div>
  );
}
