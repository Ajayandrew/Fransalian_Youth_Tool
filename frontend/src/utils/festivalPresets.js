import {
  Sparkles,
  Sun,
  Flame,
  TreePine,
  Church,
  Heart,
  Crown,
  Flag,
  PartyPopper,
  Star
} from 'lucide-react';

export const FESTIVAL_PRESETS = [
  {
    id: 'new_year',
    label: 'New Year',
    badge: 'Happy New Year',
    title: 'Happy New Year!',
    message: 'Wishing every youth member a blessed, joyful, and faith-filled year ahead.',
    gradient: 'from-amber-600 via-orange-600 to-indigo-900',
    pillClass: 'bg-amber-300/20 border-amber-200/40 text-amber-100',
    icon: PartyPopper,
    swatch: '#d97706'
  },
  {
    id: 'pongal',
    label: 'Pongal',
    badge: 'Harvest Festival',
    title: 'Happy Pongal!',
    message: 'May the harvest season bring abundance, gratitude, peace, and happiness to every family.',
    gradient: 'from-yellow-600 via-amber-600 to-emerald-800',
    pillClass: 'bg-yellow-200/20 border-yellow-200/40 text-yellow-100',
    icon: Sun,
    swatch: '#ca8a04'
  },
  {
    id: 'diwali',
    label: 'Diwali',
    badge: 'Festival of Lights',
    title: 'Happy Diwali!',
    message: 'May the light of hope, peace, and kindness brighten every home and heart.',
    gradient: 'from-orange-700 via-rose-700 to-purple-900',
    pillClass: 'bg-amber-300/20 border-amber-200/40 text-amber-100',
    icon: Flame,
    swatch: '#ea580c'
  },
  {
    id: 'christmas',
    label: 'Christmas',
    badge: 'Christmas Blessings',
    title: 'Merry Christmas!',
    message: 'May the peace and joy of Christ fill your hearts, homes, and our youth community.',
    gradient: 'from-rose-800 via-emerald-800 to-slate-900',
    pillClass: 'bg-emerald-400/20 border-amber-200/40 text-amber-100',
    icon: TreePine,
    swatch: '#047857'
  },
  {
    id: 'easter',
    label: 'Easter',
    badge: 'He Is Risen',
    title: 'Happy Easter!',
    message: 'Rejoice in the hope and love of the Risen Lord. Blessed Easter to all!',
    gradient: 'from-purple-800 via-violet-700 to-indigo-900',
    pillClass: 'bg-purple-300/20 border-amber-200/40 text-amber-100',
    icon: Church,
    swatch: '#7e22ce'
  },
  {
    id: 'good_friday',
    label: 'Good Friday',
    badge: 'Solemn Remembrance',
    title: 'Blessed Good Friday',
    message: 'Remembering His boundless love and sacrifice with prayer and humility.',
    gradient: 'from-slate-800 via-purple-950 to-slate-950',
    pillClass: 'bg-white/15 border-white/30 text-slate-100',
    icon: Heart,
    swatch: '#4c1d95'
  },
  {
    id: 'marian',
    label: 'Marian Feast',
    badge: 'Feast Day Wishes',
    title: 'Happy Feast Day!',
    message: 'Seeking the intercession and blessings of Mother Mary for our youth movement.',
    gradient: 'from-sky-800 via-blue-700 to-indigo-950',
    pillClass: 'bg-sky-300/20 border-sky-200/40 text-sky-100',
    icon: Crown,
    swatch: '#0284c7'
  },
  {
    id: 'independence',
    label: 'Independence Day',
    badge: 'Unity & Pride',
    title: 'Happy Independence Day!',
    message: 'Celebrating freedom, unity, and service to our nation and community.',
    gradient: 'from-orange-600 via-slate-700 to-emerald-800',
    pillClass: 'bg-white/15 border-white/30 text-white',
    icon: Flag,
    swatch: '#059669'
  },
  {
    id: 'republic',
    label: 'Republic Day',
    badge: 'Proud Nation',
    title: 'Happy Republic Day!',
    message: 'Honoring justice, liberty, equality, and fraternity across our parish and nation.',
    gradient: 'from-amber-600 via-indigo-800 to-emerald-800',
    pillClass: 'bg-white/15 border-white/30 text-white',
    icon: Star,
    swatch: '#2563eb'
  },
  {
    id: 'custom',
    label: 'Custom Festival',
    badge: 'Special Wishes',
    title: 'Warm Festive Wishes!',
    message: 'Wishing all members joy, peace, and blessings on this special occasion.',
    gradient: 'from-indigo-700 via-fuchsia-700 to-rose-700',
    pillClass: 'bg-white/20 border-white/30 text-white',
    icon: Sparkles,
    swatch: '#c026d3'
  }
];

export function getFestivalPreset(presetId) {
  return FESTIVAL_PRESETS.find((p) => p.id === presetId) || FESTIVAL_PRESETS[0];
}
