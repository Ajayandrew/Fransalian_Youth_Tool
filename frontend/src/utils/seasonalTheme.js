import {
  TreePine,
  Snowflake,
  Gift,
  Star,
  PartyPopper,
  Sun,
  Sunrise,
  Sparkles,
  Church,
  Flower2,
  HeartHandshake,
  Crown,
  Flower,
  Heart,
  Flame,
  Leaf,
  Award
} from 'lucide-react';

export const SEASONAL_THEMES = {
  christmas: {
    id: 'christmas',
    label: 'Christmas Season',
    shortLabel: 'Christmas',
    badgeText: 'Advent & Christmas Season',
    greeting: 'Merry Christmas & Joyful Advent!',
    monthsLabel: 'December',
    icon: TreePine,
    accentIcon: Snowflake,
    decorIcons: [TreePine, Snowflake, Gift, Star],
    showSnow: true,
    bannerGradient: 'from-rose-900 via-emerald-900 to-slate-900',
    bannerPillClass: 'bg-emerald-500/25 border-amber-300/40 text-amber-200',
    bannerSubtitleClass: 'text-rose-100/90',
    navActiveClass: 'bg-emerald-700 text-white shadow-md shadow-emerald-700/20',
    navHoverClass: 'text-slate-600 hover:text-emerald-700 hover:bg-emerald-50/70',
    brandBadgeClass: 'bg-rose-700 shadow-rose-700/30',
    navbarPillClass: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
    loginBadgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    accentTextClass: 'text-emerald-700',
    swatchColor: '#047857'
  },
  new_year: {
    id: 'new_year',
    label: 'New Year & Pongal',
    shortLabel: 'New Year',
    badgeText: 'New Year & Harvest Joy',
    greeting: 'Happy New Year & Pongal Blessings!',
    monthsLabel: 'January',
    icon: PartyPopper,
    accentIcon: Sun,
    decorIcons: [PartyPopper, Sun, Sunrise, Sparkles],
    showSnow: false,
    bannerGradient: 'from-amber-800 via-orange-700 to-indigo-950',
    bannerPillClass: 'bg-amber-400/20 border-amber-300/40 text-amber-200',
    bannerSubtitleClass: 'text-amber-100/90',
    navActiveClass: 'bg-amber-600 text-white shadow-md shadow-amber-600/20',
    navHoverClass: 'text-slate-600 hover:text-amber-700 hover:bg-amber-50/70',
    brandBadgeClass: 'bg-amber-600 shadow-amber-600/30',
    navbarPillClass: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100',
    loginBadgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    accentTextClass: 'text-amber-700',
    swatchColor: '#d97706'
  },
  easter: {
    id: 'easter',
    label: 'Lent & Easter',
    shortLabel: 'Easter',
    badgeText: 'Lenten Grace & Risen Joy',
    greeting: 'Blessed Lent & Easter Season!',
    monthsLabel: 'Mar – Apr',
    icon: Church,
    accentIcon: Flower2,
    decorIcons: [Church, Flower2, Sunrise, HeartHandshake],
    showSnow: false,
    bannerGradient: 'from-purple-900 via-violet-800 to-slate-900',
    bannerPillClass: 'bg-purple-400/25 border-amber-300/40 text-amber-200',
    bannerSubtitleClass: 'text-purple-100/90',
    navActiveClass: 'bg-purple-700 text-white shadow-md shadow-purple-700/20',
    navHoverClass: 'text-slate-600 hover:text-purple-700 hover:bg-purple-50/70',
    brandBadgeClass: 'bg-purple-700 shadow-purple-700/30',
    navbarPillClass: 'bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100',
    loginBadgeClass: 'bg-purple-100 text-purple-800 border-purple-200',
    accentTextClass: 'text-purple-700',
    swatchColor: '#7e22ce'
  },
  marian: {
    id: 'marian',
    label: 'Marian Feast & Unity',
    shortLabel: 'Marian',
    badgeText: 'Marian Feast & Youth Unity',
    greeting: 'Assumption & Independence Blessings!',
    monthsLabel: 'August',
    icon: Crown,
    accentIcon: Star,
    decorIcons: [Crown, Star, Flower, Heart],
    showSnow: false,
    bannerGradient: 'from-sky-900 via-blue-800 to-slate-900',
    bannerPillClass: 'bg-sky-400/25 border-sky-200/40 text-sky-100',
    bannerSubtitleClass: 'text-sky-100/90',
    navActiveClass: 'bg-sky-600 text-white shadow-md shadow-sky-600/20',
    navHoverClass: 'text-slate-600 hover:text-sky-700 hover:bg-sky-50/70',
    brandBadgeClass: 'bg-sky-600 shadow-sky-600/30',
    navbarPillClass: 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100',
    loginBadgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
    accentTextClass: 'text-sky-700',
    swatchColor: '#0284c7'
  },
  harvest: {
    id: 'harvest',
    label: 'Youth & Light Festival',
    shortLabel: 'Youth Fest',
    badgeText: 'Season of Light & Thanksgiving',
    greeting: 'Shine Bright in Faith & Fellowship!',
    monthsLabel: 'Oct – Nov',
    icon: Flame,
    accentIcon: Leaf,
    decorIcons: [Flame, Leaf, Award, Sparkles],
    showSnow: false,
    bannerGradient: 'from-orange-900 via-rose-800 to-slate-900',
    bannerPillClass: 'bg-orange-400/25 border-amber-300/40 text-amber-200',
    bannerSubtitleClass: 'text-orange-100/90',
    navActiveClass: 'bg-orange-600 text-white shadow-md shadow-orange-600/20',
    navHoverClass: 'text-slate-600 hover:text-orange-700 hover:bg-orange-50/70',
    brandBadgeClass: 'bg-orange-600 shadow-orange-600/30',
    navbarPillClass: 'bg-orange-50 text-orange-800 border-orange-200 hover:bg-orange-100',
    loginBadgeClass: 'bg-orange-100 text-orange-800 border-orange-200',
    accentTextClass: 'text-orange-700',
    swatchColor: '#ea580c'
  },
  default: {
    id: 'default',
    label: 'Standard (Ordinary Time)',
    shortLabel: 'Standard',
    badgeText: 'Youth Movement',
    greeting: 'Dues, Accounts, Attendance & Events',
    monthsLabel: 'Year-Round',
    icon: Sparkles,
    accentIcon: Award,
    decorIcons: [Sparkles, Church, Award, Sun],
    showSnow: false,
    bannerGradient: 'from-indigo-900 via-indigo-800 to-slate-900',
    bannerPillClass: 'bg-indigo-500/30 border-indigo-400/40 text-amber-300',
    bannerSubtitleClass: 'text-indigo-200',
    navActiveClass: 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20',
    navHoverClass: 'text-slate-600 hover:text-indigo-600 hover:bg-slate-100/90',
    brandBadgeClass: 'bg-indigo-600 shadow-indigo-600/30',
    navbarPillClass: 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200',
    loginBadgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    accentTextClass: 'text-indigo-600',
    swatchColor: '#4f46e5'
  }
};

export const SEASON_ORDER = ['christmas', 'new_year', 'easter', 'marian', 'harvest', 'default'];

/**
 * Determine seasonal theme ID from a Date object (1-based calendar month).
 */
export function getSeasonIdByDate(date = new Date()) {
  const month = date.getMonth() + 1;
  if (month === 12) return 'christmas';
  if (month === 1) return 'new_year';
  if (month === 3 || month === 4) return 'easter';
  if (month === 8) return 'marian';
  if (month === 10 || month === 11) return 'harvest';
  return 'default';
}

export function resolveSeasonalTheme(overrideId = 'auto', date = new Date()) {
  const detectedId = getSeasonIdByDate(date);
  const activeId =
    overrideId && overrideId !== 'auto' && SEASONAL_THEMES[overrideId]
      ? overrideId
      : detectedId;

  return {
    detectedId,
    theme: SEASONAL_THEMES[activeId] || SEASONAL_THEMES.default
  };
}
