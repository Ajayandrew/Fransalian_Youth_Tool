import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Settings2, X } from 'lucide-react';
import { getFestivalPreset } from '../utils/festivalPresets';
import { getImageUrl } from '../utils/urlUtils';

const DISMISS_KEY_PREFIX = 'fy_festival_banner_dismissed_';

const getDismissKey = (banner) =>
  banner
    ? `${DISMISS_KEY_PREFIX}${banner.preset || ''}_${banner.title || ''}_${banner.message || ''}_${banner.imageUrl || ''}_${banner.imageOnly ? '1' : '0'}`
    : '';

const isBannerDismissed = (key) => {
  if (!key) return false;
  try {
    return sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
};

function buildParticles(effect, count) {
  const symbols = effect?.symbols || ['✦', '★', '●'];
  const colors = effect?.colors || ['#fde047', '#ffffff'];
  const mode = effect?.mode || 'twinkle';

  return Array.from({ length: count }, (_, i) => {
    const left = ((i * 37 + 11) % 94) + 3;
    const top = mode === 'up'
      ? 65 + ((i * 23) % 35)
      : mode === 'down'
      ? -6 - ((i * 7) % 12)
      : 6 + ((i * 29) % 86);
    const duration = mode === 'twinkle'
      ? 2.2 + ((i * 13) % 22) / 10
      : 4.5 + ((i * 17) % 45) / 10;
    const delay = -((i * 0.7) % 5);
    const size = 10 + ((i * 5) % 12);

    return {
      id: i,
      symbol: symbols[i % symbols.length],
      color: colors[i % colors.length],
      left: `${left}%`,
      top: `${top}%`,
      duration: `${duration}s`,
      delay: `${delay}s`,
      size: `${size}px`,
      mode
    };
  });
}

export default function FestivalWishBanner({ banner, isAdmin = false, preview = false }) {
  const bannerKey = getDismissKey(banner);

  const [dismissed, setDismissed] = useState(() =>
    preview || !banner?.enabled ? false : isBannerDismissed(bannerKey)
  );

  useEffect(() => {
    if (preview || !bannerKey) {
      setDismissed(false);
      return;
    }
    if (!banner?.enabled) {
      setDismissed(false);
      try {
        sessionStorage.removeItem(bannerKey);
      } catch {}
      return;
    }
    setDismissed(isBannerDismissed(bannerKey));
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

  const preset = getFestivalPreset(banner?.theme || banner?.preset);
  const particles = useMemo(
    () => buildParticles(preset.effect, preview ? 12 : 22),
    [preset.id, preview]
  );

  if (!banner) return null;
  if (!preview && (!banner.enabled || dismissed)) return null;

  const Icon = preset.icon || Sparkles;
  const displayTitle = (banner.title || '').trim() || preset.title;
  const displayMessage = (banner.message || '').trim() || preset.message;
  const glowColor = preset.effect?.glow || 'rgba(255,255,255,0.4)';
  const ringBorder = preset.effect?.ringBorder || 'border-white/40';
  const bannerImage = banner.imageUrl ? getImageUrl(banner.imageUrl) : '';
  const showImageOnly = Boolean(bannerImage && banner.imageOnly);

  const cardContent = showImageOnly ? (
    <div
      className={`relative overflow-hidden rounded-3xl bg-slate-900 shadow-2xl border border-white/25 ${
        preview ? 'w-full' : 'w-full max-w-xl fest-pop-in'
      }`}
    >
      <img
        src={bannerImage}
        alt={displayTitle}
        className={`w-full block ${preview ? 'max-h-72 object-cover' : 'max-h-[75vh] object-contain bg-slate-950'}`}
      />

      {/* Diagonal light sweep shimmer */}
      <div
        aria-hidden="true"
        className="fest-shimmer pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent"
      />

      {/* Festival-specific animated particle layer */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {particles.map((p) => (
          <span
            key={p.id}
            className={`fest-particle absolute select-none leading-none font-bold ${
              p.mode === 'down'
                ? 'fest-particle-down'
                : p.mode === 'up'
                ? 'fest-particle-up'
                : 'fest-particle-twinkle'
            }`}
            style={{
              left: p.left,
              top: p.top,
              fontSize: p.size,
              color: p.color,
              animationDuration: p.duration,
              animationDelay: p.delay,
              textShadow: `0 0 8px ${p.color}`
            }}
          >
            {p.symbol}
          </span>
        ))}
      </div>

      {!preview && (
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close wish banner"
          title="Close"
          className="absolute right-3 top-3 z-20 p-2 rounded-full bg-slate-950/60 hover:bg-slate-950/85 hover:rotate-90 text-white border border-white/30 backdrop-blur-xs transition-all duration-200 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  ) : (
    <div
      className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${preset.gradient} text-white shadow-2xl border border-white/25 ${
        preview ? 'p-6 sm:p-7' : 'p-7 sm:p-10 w-full max-w-lg text-center fest-pop-in'
      }`}
    >
      {/* Optional uploaded background image */}
      {bannerImage && (
        <>
          <img
            src={bannerImage}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/60 via-slate-950/50 to-slate-950/75"
          />
        </>
      )}

      {/* Diagonal light sweep shimmer */}
      <div
        aria-hidden="true"
        className="fest-shimmer pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent"
      />

      {/* Ambient corner glows */}
      <div
        aria-hidden="true"
        className="fest-glow-pulse pointer-events-none absolute -left-10 -top-10 w-44 h-44 rounded-full blur-3xl"
        style={{ backgroundColor: glowColor }}
      />
      <div
        aria-hidden="true"
        className="fest-glow-pulse pointer-events-none absolute -right-10 -bottom-10 w-48 h-48 rounded-full blur-3xl"
        style={{ backgroundColor: glowColor, animationDelay: '-1.4s' }}
      />

      {/* Festival-specific animated particle layer */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {particles.map((p) => (
          <span
            key={p.id}
            className={`fest-particle absolute select-none leading-none font-bold ${
              p.mode === 'down'
                ? 'fest-particle-down'
                : p.mode === 'up'
                ? 'fest-particle-up'
                : 'fest-particle-twinkle'
            }`}
            style={{
              left: p.left,
              top: p.top,
              fontSize: p.size,
              color: p.color,
              animationDuration: p.duration,
              animationDelay: p.delay,
              textShadow: `0 0 8px ${p.color}`
            }}
          >
            {p.symbol}
          </span>
        ))}
      </div>

      {/* Close button */}
      {!preview && (
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close wish banner"
          title="Close"
          className="absolute right-4 top-4 z-20 p-2 rounded-full bg-white/15 hover:bg-white/30 hover:rotate-90 text-white border border-white/25 transition-all duration-200 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      {/* Main Content */}
      <div
        className={`relative z-10 flex flex-col ${
          preview ? 'items-start gap-2.5' : 'items-center gap-4'
        }`}
      >
        {/* Floating animated festival emblem with rotating ring */}
        <div className="relative flex items-center justify-center my-1">
          <div
            aria-hidden="true"
            className={`fest-ring-spin absolute ${
              preview ? 'w-14 h-14' : 'w-24 h-24'
            } rounded-full border-2 border-dashed ${ringBorder}`}
          />
          <div
            aria-hidden="true"
            className={`fest-glow-pulse absolute ${
              preview ? 'w-12 h-12' : 'w-20 h-20'
            } rounded-full blur-xl`}
            style={{ backgroundColor: glowColor }}
          />
          <div
            className={`fest-icon-float relative flex items-center justify-center rounded-2xl bg-white/20 backdrop-blur-xs border border-white/35 shadow-xl ${
              preview ? 'w-11 h-11' : 'w-16 h-16'
            }`}
          >
            <Icon className={preview ? 'w-5 h-5 text-amber-100' : 'w-8 h-8 text-amber-100'} />
          </div>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-extrabold uppercase tracking-wider backdrop-blur-xs ${preset.pillClass}`}
        >
          <Sparkles className="w-3 h-3" />
          <span>{preset.badge}</span>
        </div>

        <h2
          className={`font-black tracking-tight text-white drop-shadow-sm ${
            preview ? 'text-xl sm:text-2xl' : 'text-3xl sm:text-4xl'
          }`}
        >
          {displayTitle}
        </h2>

        <p
          className={`font-medium text-white/95 leading-relaxed ${
            preview ? 'text-xs sm:text-sm max-w-2xl' : 'text-sm sm:text-base max-w-md'
          }`}
        >
          {displayMessage}
        </p>

        {!preview && (
          <div className="pt-2 flex items-center justify-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={handleClose}
              className="px-7 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-amber-50 hover:scale-105 active:scale-95 font-black text-xs uppercase tracking-wider shadow-lg transition-all duration-150 cursor-pointer"
            >
              Close
            </button>
            {isAdmin && (
              <Link
                to="/settings"
                onClick={handleClose}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-xs font-bold text-white transition"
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
      className="fest-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm"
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
