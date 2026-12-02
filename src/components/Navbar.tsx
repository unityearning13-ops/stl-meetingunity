import React, { useState, useEffect } from 'react';
import {
  Menu,
  X,
  LogOut,
  Download,
  Calendar,
  FileSpreadsheet,
  Users,
  ShieldCheck,
  Award,
  CalendarCheck,
  Wallet,
  ChevronRight,
} from 'lucide-react';
import { AuthSession } from '../types';

interface NavbarProps {
  session: AuthSession | null;
  onOpenLogin: (role: 'ADMIN' | 'STL') => void;
  onLogout: () => void;
  activeView: string;
  setActiveView: (view: string) => void;
  showInstallApp?: boolean;
  onOpenInstallApp?: () => void;
}

const ADMIN_LINKS = [
  { id: 'admin_stls', label: 'STLs', icon: ShieldCheck },
  { id: 'admin_team_leaders', label: 'Team Leaders', icon: Users },
  { id: 'admin_team_trainers', label: 'Team Trainers', icon: Award },
  { id: 'admin_attendance', label: 'Attendance', icon: CalendarCheck },
  { id: 'admin_sheet', label: 'Monthly Sheet', icon: FileSpreadsheet },
  { id: 'admin_settings', label: 'Fines & Wallets', icon: Wallet },
];

const STL_LINKS = [
  { id: 'attendance', label: 'Daily Attendance', icon: Calendar },
  { id: 'stl_sheet', label: 'Monthly Sheet', icon: FileSpreadsheet },
  { id: 'stl_manage', label: 'Manage Team', icon: Users },
];

export const Navbar: React.FC<NavbarProps> = ({
  session,
  onLogout,
  activeView,
  setActiveView,
  showInstallApp = false,
  onOpenInstallApp,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [activeView, session?.role]);

  const navLinks = session?.role === 'ADMIN' ? ADMIN_LINKS : STL_LINKS;

  const handleSelectView = (viewId: string) => {
    setActiveView(viewId);
    setDrawerOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200 text-slate-900 shrink-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 h-14 sm:h-16">
            {/* Brand Logo + Wordmark */}
            <button
              type="button"
              onClick={() =>
                handleSelectView(session?.role === 'ADMIN' ? 'admin_attendance' : 'attendance')
              }
              className="flex items-center gap-2.5 text-left min-w-0 group"
            >
              <img
                src="/icon.svg"
                alt="Unity Earning"
                className="w-8 h-8 rounded-md shrink-0 border border-slate-200"
              />
              <span className="font-display font-bold tracking-tight text-slate-900 text-xs sm:text-sm md:text-base leading-tight group-hover:text-[#0F294A] transition-colors truncate">
                Unity Earning E-Learning Platform
              </span>
            </button>

            {/* Desktop Single-line Navigation */}
            {session && (
              <nav
                className="hidden lg:flex items-center gap-6 h-full"
                aria-label="Primary Navigation"
              >
                {navLinks.map((link) => {
                  const isActive = activeView === link.id;
                  return (
                    <button
                      key={link.id}
                      type="button"
                      onClick={() => handleSelectView(link.id)}
                      className={`h-full inline-flex items-center text-[13px] whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                        isActive
                          ? 'border-[#0F294A] text-slate-900 font-semibold'
                          : 'border-transparent text-slate-600 hover:text-slate-900 font-medium'
                      }`}
                    >
                      {link.label}
                    </button>
                  );
                })}
              </nav>
            )}

            {/* Desktop Actions & Mobile 3-Line Menu Trigger */}
            {session && (
              <div className="flex items-center gap-3 shrink-0">
                <div className="hidden lg:flex items-center gap-3">
                  <div className="text-xs text-slate-600 flex items-center gap-2">
                    <span className="font-semibold text-slate-900 whitespace-nowrap">
                      {session.role === 'ADMIN' ? 'Administrator' : session.stl?.name}
                    </span>
                    {session.role === 'STL' && session.stl?.phone && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-mono text-slate-500 tabular-nums whitespace-nowrap">
                          {session.stl.phone}
                        </span>
                      </>
                    )}
                  </div>

                  {session.role === 'STL' && showInstallApp && onOpenInstallApp && (
                    <button
                      type="button"
                      onClick={onOpenInstallApp}
                      className="min-h-[38px] px-3 text-xs font-semibold text-white bg-[#0F294A] hover:bg-[#1E3A5F] rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Install App</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onLogout}
                    className="min-h-[38px] px-3.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                    aria-label="Sign out"
                  >
                    <LogOut className="w-3.5 h-3.5 text-slate-500" />
                    <span>Sign Out</span>
                  </button>
                </div>

                {/* Mobile / Tablet 3-Line Menu Button */}
                <button
                  type="button"
                  onClick={() => setDrawerOpen((prev) => !prev)}
                  className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-md border border-slate-200 transition-colors"
                  aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
                  aria-expanded={drawerOpen}
                >
                  {drawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Slide-Over 3-Line Navigation Drawer */}
      {session && drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />

          <aside
            className="relative z-10 w-80 max-w-[85vw] h-full bg-white border-l border-slate-200 shadow-2xl flex flex-col"
            aria-label="Mobile Navigation"
          >
            {/* Drawer Header */}
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/icon.svg"
                  alt="Unity Earning"
                  className="w-8 h-8 rounded-md shrink-0 border border-slate-200"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">
                    {session.role === 'ADMIN' ? 'Administrator' : session.stl?.name}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 truncate tabular-nums">
                    {session.role === 'ADMIN' ? 'Admin Console' : session.stl?.phone}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Menu Items */}
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {session.role === 'ADMIN' ? 'Admin Menu' : 'STL Menu'}
              </div>

              {navLinks.map((link) => {
                const Icon = link.icon;
                const isActive = activeView === link.id;
                return (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => handleSelectView(link.id)}
                    className={`w-full min-h-[44px] px-3 rounded-md text-xs font-medium flex items-center justify-between gap-2 transition-colors ${
                      isActive
                        ? 'bg-[#0F294A] text-white font-semibold'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-white' : 'text-slate-500'
                        }`}
                      />
                      <span>{link.label}</span>
                    </span>
                    <ChevronRight
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-white/80' : 'text-slate-400'
                      }`}
                    />
                  </button>
                );
              })}

              {session.role === 'STL' && showInstallApp && onOpenInstallApp && (
                <div className="pt-2 mt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onOpenInstallApp();
                    }}
                    className="w-full min-h-[44px] px-3 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-semibold flex items-center gap-2.5 transition-colors"
                  >
                    <Download className="w-4 h-4 text-[#0F294A]" />
                    <span>Install Mobile App</span>
                  </button>
                </div>
              )}
            </nav>

            {/* Drawer Footer: Sign Out */}
            <div className="p-3 border-t border-slate-200 bg-slate-50">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onLogout();
                }}
                className="w-full min-h-[44px] px-3.5 rounded-md bg-white hover:bg-rose-50 text-rose-700 border border-slate-300 hover:border-rose-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
