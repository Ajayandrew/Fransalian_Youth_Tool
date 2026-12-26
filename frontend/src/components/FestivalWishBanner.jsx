import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Settings2 } from 'lucide-react';
import { getFestivalPreset } from '../utils/festivalPresets';

export default function FestivalWishBanner({ banner, isAdmin = false, preview = false }) {
  if (!banner) return null;
  if (!preview && !banner.enabled) return null;

  const preset = getFestivalPreset(banner.theme || banner.preset);
  const Icon = preset.icon || Sparkles;
  const displayTitle = (banner.title || '').trim() || preset.title;
  const displayMessage = (banner.message || '').trim() || preset.message;

  return (
    <div
      className={`relative overflow-hidden rounded-3xl bg-gradient-to-r ${preset.gradient} p-5 sm:p-6 text-white shadow-lg border border-white/15`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-4 -top-4 w-36 h-36 rounded-full bg-white/10 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-6 top-1/2 -translate-y-1/2 opacity-15"
      >
        <Icon className="w-24 h-24 sm:w-28 sm:h-28" />
      </div>

      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-extrabold uppercase tracking-wider ${preset.pillClass}`}>
            <Icon className="w-3.5 h-3.5" />
            <span>{preset.badge}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
            {displayTitle}
          </h2>
          <p className="text-xs sm:text-sm font-medium text-white/90 leading-relaxed">
            {displayMessage}
          </p>
        </div>

        {isAdmin && !preview && (
          <Link
            to="/settings"
            className="self-start sm:self-center inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold text-white transition whitespace-nowrap"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>Manage</span>
          </Link>
        )}
      </div>
    </div>
  );
}
