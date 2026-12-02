/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  STL,
  Member,
  Attendance,
  Transaction,
  SystemSettings,
  AuthSession,
} from './types';
import { testFirestoreConnection } from './firebase';
import {
  subscribeSettings,
  subscribeSTLs,
  subscribeMembers,
  subscribeAttendance,
  subscribeTransactions,
  cleanupDemoData,
} from './services/firestoreService';
import { Navbar } from './components/Navbar';
import { AuthModal } from './components/AuthModal';
import { STLAttendanceView } from './components/STLAttendanceView';
import { AdminDashboard } from './components/AdminDashboard';
import { MemberDetailModal } from './components/MemberDetailModal';
import { STLInstallPromptModal } from './components/STLInstallPromptModal';
import { usePWAInstall, checkIfAppAlreadyInstalled } from './hooks/usePWAInstall';
import { CheckCircle2, ArrowRight, ShieldCheck, UserCheck } from 'lucide-react';

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(() => {
    try {
      const stored = localStorage.getItem('unity_attendance_session');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const [activeView, setActiveView] = useState<string>(
    session?.role === 'ADMIN' ? 'admin_attendance' : 'attendance'
  );
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalRole, setAuthModalRole] = useState<'ADMIN' | 'STL'>('STL');
  const [installModalOpen, setInstallModalOpen] = useState(false);

  const { isInstallable, isInstalled, isIOS, install, markAsInstalled } = usePWAInstall();

  // Firestore real-time state
  const [settings, setSettings] = useState<SystemSettings>({
    absentPenaltyAmount: 50,
    platformName: 'Unity Earning E-Learning Platform',
  });
  const [stls, setStls] = useState<STL[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Inspected member modal
  const [inspectedMember, setInspectedMember] = useState<Member | null>(null);

  // Boot, test connection & remove any residual demo records
  useEffect(() => {
    testFirestoreConnection();
    cleanupDemoData();

    const unsubSettings = subscribeSettings((newSettings) => {
      setSettings(newSettings);
    });

    const unsubSTLs = subscribeSTLs((newList) => {
      setStls(newList);
      setIsLoading(false);
    });

    const unsubMembers = subscribeMembers((newList) => {
      setMembers(newList);
    });

    const unsubAttendance = subscribeAttendance((newList) => {
      setAttendance(newList);
    });

    const unsubTx = subscribeTransactions((newList) => {
      setTransactions(newList);
    });

    return () => {
      unsubSettings();
      unsubSTLs();
      unsubMembers();
      unsubAttendance();
      unsubTx();
    };
  }, []);

  // Automatically hide install prompt if app becomes installed, or show once on STL session boot if not installed
  useEffect(() => {
    if (isInstalled) {
      setInstallModalOpen(false);
      return;
    }
    if (session?.role === 'STL' && !isLoading) {
      let dismissedInTab = false;
      try {
        dismissedInTab = sessionStorage.getItem('unity_pwa_prompt_dismissed') === 'true';
      } catch {
        dismissedInTab = false;
      }
      if (!dismissedInTab && !checkIfAppAlreadyInstalled()) {
        setInstallModalOpen(true);
      }
    }
  }, [isInstalled, session, isLoading]);

  const handleLoginSuccess = (newSession: AuthSession) => {
    setSession(newSession);
    try {
      localStorage.setItem('unity_attendance_session', JSON.stringify(newSession));
    } catch (e) {
      console.warn(e);
    }
    showToast(
      `Signed in as ${newSession.role === 'ADMIN' ? 'Administrator' : newSession.stl?.name}`
    );

    if (newSession.role === 'ADMIN') {
      setActiveView('admin_attendance');
      setInstallModalOpen(false);
    } else {
      setActiveView('attendance');
      try {
        sessionStorage.removeItem('unity_pwa_prompt_dismissed');
      } catch {
        // ignore
      }
      if (!isInstalled && !checkIfAppAlreadyInstalled()) {
        setInstallModalOpen(true);
      }
    }
  };

  const handleLogout = () => {
    setSession(null);
    setInstallModalOpen(false);
    try {
      localStorage.removeItem('unity_attendance_session');
    } catch (e) {
      console.warn(e);
    }
    setActiveView('attendance');
    showToast('Signed out of the portal.');
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const handleOpenLogin = (role: 'ADMIN' | 'STL') => {
    setAuthModalRole(role);
    setAuthModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col antialiased selection:bg-[#0F294A] selection:text-white">
      {/* Top Navbar - Shown when logged in */}
      {session && (
        <Navbar
          session={session}
          onOpenLogin={handleOpenLogin}
          onLogout={handleLogout}
          activeView={activeView}
          setActiveView={setActiveView}
          showInstallApp={session.role === 'STL' && !isInstalled}
          onOpenInstallApp={() => setInstallModalOpen(true)}
        />
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-16 right-4 sm:right-6 z-50 px-4 py-2.5 bg-white border border-slate-300 text-slate-900 text-xs font-semibold rounded-md shadow-md flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Auth Modal */}
      {authModalOpen && (
        <AuthModal
          isOpen={authModalOpen}
          role={authModalRole}
          stls={stls}
          onClose={() => setAuthModalOpen(false)}
          onLoginSuccess={handleLoginSuccess}
        />
      )}

      {/* STL Mobile App Install Popup (shown on STL login only if not already installed) */}
      {session?.role === 'STL' && !isInstalled && (
        <STLInstallPromptModal
          isOpen={installModalOpen}
          isInstallable={isInstallable}
          isIOS={isIOS}
          onInstall={install}
          onMarkInstalled={() => {
            markAsInstalled();
            setInstallModalOpen(false);
            showToast('App installed successfully.');
          }}
          onCancel={() => {
            try {
              sessionStorage.setItem('unity_pwa_prompt_dismissed', 'true');
            } catch {
              // ignore
            }
            setInstallModalOpen(false);
          }}
        />
      )}

      {/* Inspected Member Detail Modal */}
      {inspectedMember && (
        <MemberDetailModal
          member={inspectedMember}
          stl={stls.find((s) => s.id === inspectedMember.stlId)}
          allAttendance={attendance}
          transactions={transactions}
          onClose={() => setInspectedMember(null)}
        />
      )}

      {/* Main Scrollable Content Viewport */}
      <main className="flex-1 flex flex-col">
        {isLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center min-h-[50vh] space-y-3 px-4">
            <div className="w-7 h-7 border-2 border-[#0F294A] border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-medium text-slate-600">
              Loading portal workspace...
            </p>
          </div>
        ) : !session ? (
          <div className="flex-1 flex flex-col bg-[#F8FAFC]">
            {/* Formal Single-Row Masthead */}
            <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shrink-0">
              <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
                <div className="font-display font-bold text-slate-900 text-sm sm:text-base tracking-tight truncate">
                  Unity Earning E-Learning Platform
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenLogin('STL')}
                    className="min-h-[40px] px-3.5 sm:px-4 text-xs font-semibold text-white bg-[#0F294A] hover:bg-[#1E3A5F] rounded-md transition-colors whitespace-nowrap"
                  >
                    STL Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenLogin('ADMIN')}
                    className="min-h-[40px] px-3.5 sm:px-4 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap"
                  >
                    Admin Sign In
                  </button>
                </div>
              </div>
            </header>

            {/* Centered Formal Access Gateway */}
            <div className="flex-1 flex flex-col justify-center max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
              <div className="max-w-2xl space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Official Operations Portal
                </p>
                <h1 className="font-display text-2xl sm:text-4xl font-bold text-slate-900 tracking-tight leading-tight">
                  Meeting Attendance &amp; Settlement Portal
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Sign in to record daily session attendance, manage team rosters, and track balances.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-6">
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F294A]">
                      <UserCheck className="w-4 h-4" />
                      <span>Senior / Sub Team Leader</span>
                    </div>
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      STL Portal
                    </h2>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Mark daily meeting attendance and manage your Team Leaders and Team Trainers.
                    </p>
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={() => handleOpenLogin('STL')}
                      className="min-h-[42px] px-4 bg-[#0F294A] hover:bg-[#1E3A5F] text-white text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-2"
                    >
                      <span>Sign In to STL Portal</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-6">
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                      <ShieldCheck className="w-4 h-4" />
                      <span>Administration</span>
                    </div>
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      Admin Console
                    </h2>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Oversee all STL units, manage member balances, configure penalties, and export reports.
                    </p>
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={() => handleOpenLogin('ADMIN')}
                      className="min-h-[42px] px-4 bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-2"
                    >
                      <span>Sign In to Admin Console</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Compact Institutional Summary Strip */}
              <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-3 divide-x divide-slate-200">
                <div className="px-4 py-3.5">
                  <div className="text-[11px] font-medium text-slate-500">Active STLs</div>
                  <div className="font-mono text-base sm:text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                    {stls.length}
                  </div>
                </div>
                <div className="px-4 py-3.5">
                  <div className="text-[11px] font-medium text-slate-500">Team Members</div>
                  <div className="font-mono text-base sm:text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                    {members.length}
                  </div>
                </div>
                <div className="px-4 py-3.5">
                  <div className="text-[11px] font-medium text-slate-500">Absence Penalty</div>
                  <div className="font-mono text-base sm:text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                    BDT {settings.absentPenaltyAmount || 50}
                  </div>
                </div>
              </div>
            </div>

            {/* Quiet Footer */}
            <footer className="mt-auto border-t border-slate-200 bg-white py-3.5 px-4 sm:px-6 text-center text-xs text-slate-500">
              <span>Unity Earning E-Learning Platform · Attendance &amp; Financial Settlement System</span>
            </footer>
          </div>
        ) : session.role === 'STL' || activeView === 'attendance' ? (
          <div className="flex-1">
            <STLAttendanceView
              session={session}
              stls={stls}
              members={members}
              attendance={attendance}
              settings={settings}
              onOpenLogin={handleOpenLogin}
              onOpenMemberDetail={(m) => setInspectedMember(m)}
              onLogout={handleLogout}
            />
          </div>
        ) : session.role === 'ADMIN' ? (
          <div className="flex-1">
            <AdminDashboard
              stls={stls}
              members={members}
              attendance={attendance}
              transactions={transactions}
              settings={settings}
              activeTab={
                activeView === 'admin_team_leaders'
                  ? 'team_leaders'
                  : activeView === 'admin_team_trainers'
                  ? 'team_trainers'
                  : activeView === 'admin_attendance'
                  ? 'attendance'
                  : activeView === 'admin_sheet'
                  ? 'sheet'
                  : activeView === 'admin_settings'
                  ? 'finances'
                  : 'stls'
              }
              setActiveTab={(tab) => {
                if (tab === 'team_leaders') setActiveView('admin_team_leaders');
                else if (tab === 'team_trainers') setActiveView('admin_team_trainers');
                else if (tab === 'attendance') setActiveView('admin_attendance');
                else if (tab === 'sheet') setActiveView('admin_sheet');
                else if (tab === 'finances') setActiveView('admin_settings');
                else setActiveView('admin_stls');
              }}
              onViewAttendanceForSTL={() => {
                setActiveView('attendance');
              }}
              onLogout={handleLogout}
            />
          </div>
        ) : null}
      </main>

      {/* Quiet Logged-in Footer */}
      {session && (
        <footer className="border-t border-slate-200 bg-white py-3 px-4 sm:px-6 text-center text-xs text-slate-500 shrink-0">
          <span>Unity Earning E-Learning Platform · STL Meeting Attendance &amp; Financial Settlement Portal</span>
        </footer>
      )}
    </div>
  );
}
