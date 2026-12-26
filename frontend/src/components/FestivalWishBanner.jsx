import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Settings2, X } from 'lucide-react';
import { getFestivalPreset } from '../utils/festivalPresets';

const DISMISS_KEY_PREFIX = 'fy_festival_banner_dismissed_';

export default function FestivalWishBanner({ banner, isAdmin = false, preview = false }) {
  const bannerKey = banner
    ? `${DISMISS_KEY_PREFIX}${banner.preset || ''}_${banner.title || ''}_${banner.message || ''}`
    : '';

  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (preview || !banner?.enabled || !bannerKey) {
      setDismissed(false);
      return;
    }
    try {
      setDismissed(sessionStorage.getItem(bannerKey) === '1');
    } catch {
      setDismissed(false);
    }
  }, [preview, banner?.enabled, bannerKey]);

  const handleClose = () => {
    setDismissed(true);
    if (bannerKey) {
      try {
        sessionStorage.setItem(bannerKey, '1');
      } catch {}
    }
  };

  useEffect(() => {
    if (preview || !banner?.enabled || dismissed) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [preview, banner?.enabled, dismissed, bannerKey]);

  if (!banner) return null;
  if (!preview && (!banner.enabled || dismissed)) return null;

  const preset = getFestivalPreset(banner.theme || banner.preset);
  const Icon = preset.icon || Sparkles;
  const displayTitle = (banner.title || '').trim() || preset.title;
  const displayMessage = (banner.message || '').trim() || preset.message;

  const cardContent = (
    <div
      className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${preset.gradient} text-white shadow-2xl border border-white/20 ${
        preview ? 'p-5 sm:p-6' : 'p-7 sm:p-10 w-full max-w-lg text-center'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-8 -top-8 w-40 h-40 rounded-full bg-white/10 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-6 -bottom-6 w-44 h-44 rounded-full bg-amber-300/15 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-5 bottom-4 opacity-15"
      >
        <Icon className={preview ? 'w-24 h-24' : 'w-28 h-28'} />
      </div>

      {!preview && (
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close wish banner"
          title="Close"
          className="absolute right-4 top-4 z-20 p-2 rounded-full bg-white/15 hover:bg-white/30 text-white border border-white/25 transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      <div
        className={`relative z-10 flex flex-col ${
          preview ? 'items-start gap-2' : 'items-center gap-4'
        }`}
      >
        {!preview && (
          <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shadow-lg">
            <Icon className="w-8 h-8 text-amber-200" />
          </div>
        )}

        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-extrabold uppercase tracking-wider ${preset.pillClass}`}
        >
          <Icon className="w-3.5 h-3.5" />
          <span>{preset.badge}</span>
        </div>

        <h2
          className={`font-black tracking-tight text-white ${
            preview ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
          }`}
        >
          {displayTitle}
        </h2>

        <p
          className={`font-medium text-white/90 leading-relaxed ${
            preview ? 'text-xs sm:text-sm max-w-2xl' : 'text-sm sm:text-base max-w-md'
          }`}
        >
          {displayMessage}
        </p>

        {!preview && (
          <div className="pt-2 flex items-center justify-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={handleClose}
              className="px-6 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-amber-50 font-black text-xs uppercase tracking-wider shadow-lg transition cursor-pointer"
            >
              Close
            </button>
            {isAdmin && (
              <Link
                to="/settings"
                onClick={handleClose}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold text-white transition"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>Manage</span>
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (preview) {
    return cardContent;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm animate-fade-in"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={displayTitle}
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg flex justify-center">
        {cardContent}
      </div>
    </div>
  );
}
