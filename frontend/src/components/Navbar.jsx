import React, { useState, useEffect, useRef } from 'react';
import { Menu, LogOut, KeyRound, Lock, Mail, X, Search, Check, RotateCcw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useDataCache } from '../context/DataContext';
import { useTheme } from '../context/ThemeContext';
import RoleLoginModal from './RoleLoginModal';
import PhotoLightboxModal from './PhotoLightboxModal';
import CommandPaletteModal from './CommandPaletteModal';
import { getImageUrl } from '../utils/urlUtils';
import toast from 'react-hot-toast';

export default function Navbar({ onToggleMobileSidebar }) {
  const { user, logout, updateUserProfile } = useAuth();
  const { settings: rawSettings } = useSettings();
  const { cache } = useDataCache();
  const {
    seasonalTheme,
    seasonOverride,
    setSeasonOverride,
    detectedSeason,
    seasonOptions
  } = useTheme();
  const settings = rawSettings || {};

  const cachedMembers = cache['members{}']?.members || cache['members']?.members || [];
  const cachedLeadership = cache['dashboard{}']?.leadership || [];
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [showLogoModal, setShowLogoModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showSeasonMenu, setShowSeasonMenu] = useState(false);
  const seasonMenuRef = useRef(null);

  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette(prev => !prev);
      }
      if (e.key === 'Escape') {
        setShowSeasonMenu(false);
      }
    };
    const handleOutsideClick = (e) => {
      if (seasonMenuRef.current && !seasonMenuRef.current.contains(e.target)) {
        setShowSeasonMenu(false);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    window.addEventListener('mousedown', handleOutsideClick);
    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown);
      window.removeEventListener('mousedown', handleOutsideClick);
    };
  }, []);

  const SeasonIcon = seasonalTheme.icon;

  const [accountEmail, setAccountEmail] = useState('');
  const [accountBloodGroup, setAccountBloodGroup] = useState('O+');
  const [accountPassword, setAccountPassword] = useState('');
  const [accountConfirmPassword, setAccountConfirmPassword] = useState('');
  const [updating, setUpdating] = useState(false);

  const isYouthMember = user?.role === 'Youth Member';

  const handleOpenAccountModal = () => {
    if (isYouthMember) {
      return toast.error('Youth members are not allowed to change credentials. Please contact a Youth Leader or Administrator.');
    }
    if (user) {
      setAccountEmail(user.email || '');
      setAccountBloodGroup(user.bloodGroup || 'O+');
      setAccountPassword('');
      setAccountConfirmPassword('');
      setShowAccountModal(true);
    }
  };

  const handleSaveCredentials = async (e) => {
    e.preventDefault();
    if (isYouthMember) {
      return toast.error('Youth members are not allowed to change credentials.');
    }
    const cleanEmail = (accountEmail || '').trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return toast.error('Please enter a valid Email Address.');
    }
    if (accountPassword && (accountPassword.length < 6 || accountPassword.length > 100)) {
      return toast.error('New password must be between 6 and 100 characters.');
    }
    if (accountPassword && accountPassword !== accountConfirmPassword) {
      return toast.error('Passwords do not match.');
    }
    setUpdating(true);
    try {
      const res = await updateUserProfile(cleanEmail, accountPassword || undefined, accountBloodGroup);
      if (res?.success) {
        setShowAccountModal(false);
      }
    } catch (err) {
      toast.error('Failed to update profile credentials.');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <>
      <header className="h-16 bg-white border-b border-slate-200 sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between shadow-sm">
        <div className="flex items-center space-x-3">
          <button
            onClick={onToggleMobileSidebar}
            className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 md:hidden transition"
            title="Open Menu"
          >
            <Menu className="w-6 h-6" />
          </button>

          <div
            className="flex items-center space-x-2 cursor-pointer group"
            onClick={() => settings.churchLogo && setShowLogoModal(true)}
            title={settings.churchLogo ? "Click to view and download logo" : ""}
          >
            {settings.churchLogo ? (
              <img src={getImageUrl(settings.churchLogo)} alt="Logo" className="w-8 h-8 rounded-full object-contain group-hover:scale-105 transition-transform" />
            ) : (
              <div className={`w-8 h-8 rounded-full ${seasonalTheme.brandBadgeClass} flex items-center justify-center font-black text-white text-xs shadow-sm`}>
                {(settings.youthName || 'FY').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 leading-tight">{settings.youthName || 'Francisalian Youth'}</h2>
              <p className={`text-[10px] ${seasonalTheme.accentTextClass} font-bold hidden sm:block`}>{settings.churchName || 'CHURCH YOUTH MANAGEMENT SYSTEM'}</p>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2 sm:space-x-3">
          {/* Quick Command Palette Search Button */}
          <button
            onClick={() => setShowCommandPalette(true)}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition flex items-center gap-2 border border-slate-200"
            title="Open Quick Search & Command Palette (Ctrl + K)"
          >
            <Search className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden md:inline">Quick Search...</span>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 text-[9px] font-black uppercase text-slate-500 bg-white border border-slate-300 px-1.5 py-0.5 rounded shadow-xs">
              Ctrl K
            </kbd>
          </button>

          {/* Seasonal Theme Switcher Pill */}
          <div className="relative" ref={seasonMenuRef}>
            <button
              type="button"
              onClick={() => setShowSeasonMenu(prev => !prev)}
              className={`px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${seasonalTheme.navbarPillClass}`}
              title={`Active Theme: ${seasonalTheme.label} (Click to switch)`}
            >
              <SeasonIcon className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="hidden lg:inline">{seasonalTheme.shortLabel}</span>
            </button>

            {showSeasonMenu && (
              <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-xl p-2 z-50">
                <div className="px-2.5 py-1.5 border-b border-slate-100 mb-1 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-black text-slate-900 uppercase tracking-wider">Season Theme</p>
                    <p className="text-[10px] text-slate-500 font-medium">
                      {seasonOverride === 'auto'
                        ? `Auto • ${detectedSeason.monthsLabel}`
                        : `Manual preview`}
                    </p>
                  </div>
                  {seasonOverride !== 'auto' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSeasonOverride('auto');
                        setShowSeasonMenu(false);
                      }}
                      className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Auto</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSeasonOverride('auto');
                    setShowSeasonMenu(false);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    seasonOverride === 'auto'
                      ? 'bg-slate-100 text-slate-900'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                    <span>Auto ({detectedSeason.shortLabel})</span>
                  </div>
                  {seasonOverride === 'auto' && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                </button>

                <div className="my-1 border-t border-slate-100" />

                <div className="space-y-0.5 max-h-64 overflow-y-auto">
                  {seasonOptions.map((item) => {
                    const ItemIcon = item.icon;
                    const isSelected = seasonOverride === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSeasonOverride(item.id);
                          setShowSeasonMenu(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                          isSelected
                            ? 'bg-slate-100 text-slate-900'
                            : 'text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                            style={{ backgroundColor: item.swatchColor }}
                          />
                          <ItemIcon className="w-3.5 h-3.5 flex-shrink-0 text-slate-600" />
                          <span className="truncate">{item.label}</span>
                        </div>
                        <span className="text-[10px] font-semibold text-slate-400 ml-2 flex-shrink-0">
                          {isSelected ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : item.monthsLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Role Login / Switcher */}
          <button
            onClick={() => setShowRoleModal(true)}
            className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-bold transition flex items-center gap-1.5"
            title="Switch Role Access"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Role Switcher</span>
          </button>

          {/* User Info & Credentials Change Button */}
          {user && (() => {
            const EXECUTIVE_ROLES = ['parish priest', 'youth leader', 'secretary', 'treasurer'];
            const isExecRole = EXECUTIVE_ROLES.includes((user?.role || '').toLowerCase());

            const matchedMember = cachedMembers.find(m => {
              if (!m) return false;
              if (user?.email && m.email && m.email.toLowerCase() === user.email.toLowerCase()) return true;
              if (user?.id && (m._id === user.id || m.id === user.id)) return true;
              if (isExecRole && user?.role && m.role && m.role.toLowerCase() === user.role.toLowerCase()) return true;
              return false;
            });

            const matchedLeader = isExecRole
              ? cachedLeadership.find(l => l.roleTitle === user?.role || l.roleKey === (user?.role || '').toLowerCase().replace(/\s+/g, ''))
              : null;

            const rawPhoto =
              user?.photo ||
              user?.avatar ||
              (matchedMember?.photo || '') ||
              (matchedLeader?.photo || '') ||
              (user?.role === 'Parish Priest' ? settings?.parishPriestPhoto : '');

            const userPhoto = rawPhoto ? getImageUrl(rawPhoto) : null;
            const displayName = user?.fullName || matchedMember?.fullName || matchedLeader?.fullName || 'Parish Youth Member';
            const initials = displayName
              .split(' ')
              .filter(Boolean)
              .map(n => n[0])
              .join('')
              .slice(0, 2)
              .toUpperCase() || 'PY';

            return (
              <div className="flex items-center space-x-3 border-l border-slate-200 pl-3">
                <div
                  onClick={!isYouthMember ? handleOpenAccountModal : undefined}
                  className={`flex items-center space-x-2 ${!isYouthMember ? 'cursor-pointer hover:opacity-80' : ''} transition group`}
                  title={!isYouthMember ? "Click to manage your account credentials" : displayName}
                >
                  {userPhoto ? (
                    <img
                      src={userPhoto}
                      alt={displayName}
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.style.display = 'none';
                      }}
                      className="w-8 h-8 rounded-xl object-cover object-top border border-slate-200 group-hover:border-indigo-400 shadow-xs"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-800 text-white font-black text-xs flex items-center justify-center border border-indigo-400/30 shadow-xs">
                      {initials}
                    </div>
                  )}
                  <div className="hidden sm:block text-left">
                    <p className="text-xs font-bold text-slate-900 leading-tight group-hover:text-indigo-600">{displayName}</p>
                    <span className="text-[10px] font-bold text-indigo-600 uppercase">{user.role}</span>
                  </div>
                </div>

                {!isYouthMember && (
                  <button
                    onClick={() => logout()}
                    className="p-2 sm:px-3 sm:py-1.5 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold transition flex items-center space-x-1 border border-rose-100 cursor-pointer"
                    title="Logout Safely"
                  >
                    <LogOut className="w-4 h-4" />
                    <span className="hidden md:inline">Logout</span>
                  </button>
                )}
              </div>
            );
          })()}
        </div>
      </header>

      <RoleLoginModal
        isOpen={showRoleModal}
        onClose={() => setShowRoleModal(false)}
      />

      {/* Credentials Management Modal */}
      {showAccountModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Change Username & Password</h3>
                <p className="text-xs text-slate-500 font-medium">Update login credentials for {user?.role}</p>
              </div>
              <button onClick={() => setShowAccountModal(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCredentials} className="space-y-3.5 text-xs font-semibold">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Username / Email Address *</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={accountEmail}
                    onChange={(e) => setAccountEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-bold focus:outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">New Password (Leave blank to keep current)</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    minLength={6}
                    maxLength={100}
                    value={accountPassword}
                    onChange={(e) => setAccountPassword(e.target.value)}
                    placeholder="Enter new password (min 6 chars)"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              {accountPassword && (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Confirm New Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="password"
                      required
                      value={accountConfirmPassword}
                      onChange={(e) => setAccountConfirmPassword(e.target.value)}
                      placeholder="Confirm new password"
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowAccountModal(false)}
                  className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="py-2.5 px-5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-md shadow-indigo-600/20"
                >
                  {updating ? 'Saving Profile...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Logo Lightbox Modal */}
      {showLogoModal && settings.churchLogo && (
        <PhotoLightboxModal
          photoUrl={settings.churchLogo}
          title={`${settings.churchName || 'Parish'} Crest Logo`}
          subtitle={settings.youthName || 'Youth Movement'}
          allowDownload={true}
          onClose={() => setShowLogoModal(false)}
        />
      )}

      {/* Global Command Palette Modal */}
      <CommandPaletteModal
        isOpen={showCommandPalette}
        onClose={() => setShowCommandPalette(false)}
      />
    </>
  );
}
