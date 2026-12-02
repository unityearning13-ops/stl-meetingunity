import React, { useState } from 'react';
import { Menu, X, LogOut, Download } from 'lucide-react';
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
  { id: 'admin_stls', label: 'STLs' },
  { id: 'admin_team_leaders', label: 'Team Leaders' },
  { id: 'admin_team_trainers', label: 'Team Trainers' },
  { id: 'admin_attendance', label: 'Attendance' },
  { id: 'admin_sheet', label: 'Monthly Sheet' },
  { id: 'admin_settings', label: 'Fines & Wallets' },
];

export const Navbar: React.FC<NavbarProps> = ({
  session,
  onLogout,
  activeView,
  setActiveView,
  showInstallApp = false,
  onOpenInstallApp,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 text-slate-900 shrink-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-6 h-14 sm:h-16">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveView(session?.role === 'ADMIN' ? 'admin_attendance' : 'attendance')}
            className="text-left font-display font-bold tracking-tight text-slate-900 text-sm sm:text-base whitespace-nowrap shrink-0 truncate max-w-[230px] sm:max-w-none hover:text-[#0F294A] transition-colors"
          >
            Unity Earning E-Learning Platform
          </button>

          {/* Zone 2: Clean Single-line Text Navigation (Admin Desktop) */}
          {session?.role === 'ADMIN' && (
            <nav className="hidden lg:flex items-center gap-6 h-full" aria-label="Primary Navigation">
              {ADMIN_LINKS.map((link) => {
                const isActive = activeView === link.id;
                return (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => setActiveView(link.id)}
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

          {/* Zone 3: Account Identity & Sign Out Action */}
          <div className="flex items-center gap-4 shrink-0">
            {session && (
              <div className="hidden sm:flex items-center gap-3 text-xs text-slate-600">
                <span className="font-medium text-slate-900 whitespace-nowrap">
                  {session.role === 'ADMIN' ? 'Administrator' : session.stl?.name}
                </span>
                {session.role === 'STL' && session.stl?.phone && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">/</span>
                    <span className="font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {session.stl.phone}
                    </span>
                  </>
                )}
              </div>
            )}

            {session?.role === 'STL' && showInstallApp && onOpenInstallApp && (
              <button
                type="button"
                onClick={onOpenInstallApp}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F294A] hover:bg-[#1E3A5F] rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Install App</span>
              </button>
            )}

            {session && (
              <button
                type="button"
                onClick={onLogout}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                aria-label="Sign out"
              >
                <LogOut className="w-3.5 h-3.5 text-slate-500" />
                <span>Sign Out</span>
              </button>
            )}

            {session?.role === 'ADMIN' && (
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors lg:hidden border border-slate-200"
                aria-label="Toggle navigation menu"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Drawer for Admin Navigation */}
      {mobileMenuOpen && session?.role === 'ADMIN' && (
        <div className="lg:hidden bg-white border-t border-slate-200 px-4 py-3 space-y-1 shadow-md animate-fade-in">
          <div className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Navigation
          </div>
          {ADMIN_LINKS.map((link) => {
            const isActive = activeView === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => {
                  setActiveView(link.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-md text-xs transition-colors flex items-center justify-between min-h-[40px] ${
                  isActive
                    ? 'bg-[#0F294A] text-white font-semibold'
                    : 'text-slate-700 hover:bg-slate-100 font-medium'
                }`}
              >
                <span>{link.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
};
