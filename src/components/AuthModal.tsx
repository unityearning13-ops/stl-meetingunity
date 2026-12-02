import React, { useState, useEffect } from 'react';
import { ShieldCheck, UserCheck, Lock, Phone, X, AlertCircle, KeyRound, ArrowRight } from 'lucide-react';
import { STL, AuthSession } from '../types';
import { ADMIN_PASSWORD } from '../services/firestoreService';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  role: 'ADMIN' | 'STL';
  stls: STL[];
  onLoginSuccess: (session: AuthSession) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  role: initialRole,
  stls,
  onLoginSuccess,
}) => {
  const [activeRole, setActiveRole] = useState<'ADMIN' | 'STL'>(initialRole);
  const [adminPin, setAdminPin] = useState('');
  const [stlPhone, setStlPhone] = useState('');
  const [stlPassword, setStlPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setActiveRole(initialRole);
    setAdminPin('');
    setStlPhone('');
    setStlPassword('');
    setErrorMsg('');
  }, [isOpen, initialRole]);

  if (!isOpen) return null;

  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (adminPin.trim() === ADMIN_PASSWORD) {
      onLoginSuccess({ role: 'ADMIN' });
      onClose();
    } else {
      setErrorMsg('Invalid Security PIN. Access denied.');
    }
  };

  const handleSTLSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const targetSTL = stls.find(
      (s) =>
        s.phone.replace(/[\s-]/g, '') === stlPhone.trim().replace(/[\s-]/g, '') &&
        s.password === stlPassword.trim()
    );

    if (targetSTL) {
      onLoginSuccess({ role: 'STL', stl: targetSTL });
      onClose();
    } else {
      setErrorMsg('Invalid Phone Number or Password.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white rounded-lg shadow-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Unity Earning E-Learning Platform
            </p>
            <h3 className="font-display text-lg font-bold text-slate-900 tracking-tight">
              {activeRole === 'STL' ? 'STL Portal Sign In' : 'Admin Console Sign In'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 transition-colors"
            aria-label="Close sign in dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Segmented Role Switcher */}
          <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-md border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setActiveRole('STL');
                setErrorMsg('');
              }}
              className={`min-h-[38px] flex items-center justify-center gap-2 rounded text-xs font-semibold transition-colors ${
                activeRole === 'STL'
                  ? 'bg-[#0F294A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>STL Login</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveRole('ADMIN');
                setErrorMsg('');
              }}
              className={`min-h-[38px] flex items-center justify-center gap-2 rounded text-xs font-semibold transition-colors ${
                activeRole === 'ADMIN'
                  ? 'bg-[#0F294A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Admin Login</span>
            </button>
          </div>

          <p className="text-xs text-slate-500">
            {activeRole === 'STL'
              ? 'Sign in with your registered Sub Team Leader phone number and password.'
              : 'Enter the administrator security PIN to access full system controls.'}
          </p>

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-md flex items-center gap-2 text-rose-700 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {activeRole === 'STL' ? (
            <form onSubmit={handleSTLSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="tel"
                    value={stlPhone}
                    onChange={(e) => setStlPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full pl-9 pr-3 min-h-[42px] bg-white border border-slate-300 rounded-md font-mono text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20 focus:border-[#0F294A]"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    value={stlPassword}
                    onChange={(e) => setStlPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 min-h-[42px] bg-white border border-slate-300 rounded-md text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20 focus:border-[#0F294A]"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[42px] bg-[#0F294A] hover:bg-[#1E3A5F] rounded-md text-xs font-semibold text-white transition-colors flex items-center justify-center gap-2"
              >
                <span>Sign In to STL Portal</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleAdminSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Administrator Security PIN
                </label>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    maxLength={6}
                    value={adminPin}
                    onChange={(e) => setAdminPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••••"
                    className="w-full pl-9 pr-3 min-h-[42px] bg-white border border-slate-300 rounded-md font-mono text-base font-semibold tracking-[0.3em] text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20 focus:border-[#0F294A] text-center"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[42px] bg-[#0F294A] hover:bg-[#1E3A5F] rounded-md text-xs font-semibold text-white transition-colors flex items-center justify-center gap-2"
              >
                <span>Authenticate Admin</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
