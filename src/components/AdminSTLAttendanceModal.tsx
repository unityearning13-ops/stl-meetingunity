import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Calendar,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Clock,
  Save,
  Trash2,
  AlertTriangle,
  Users,
} from 'lucide-react';
import { STL, Member, Attendance, AttendanceStatus, SystemSettings } from '../types';
import { saveBatchAttendance, deleteDayAttendanceForSTL } from '../services/firestoreService';
import { ConfirmModal } from './ConfirmModal';

interface AdminSTLAttendanceModalProps {
  isOpen: boolean;
  stl: STL | null;
  stls: STL[];
  members: Member[];
  attendance: Attendance[];
  settings: SystemSettings;
  onClose: () => void;
}

export const AdminSTLAttendanceModal: React.FC<AdminSTLAttendanceModalProps> = ({
  isOpen,
  stl,
  stls,
  members,
  attendance,
  settings,
  onClose,
}) => {
  const getTodayString = () => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const [selectedSTLId, setSelectedSTLId] = useState<string>(stl?.id || stls[0]?.id || '');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayString());
  const [attendanceDraft, setAttendanceDraft] = useState<Record<string, AttendanceStatus>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [alertMsg, setAlertMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [countdown, setCountdown] = useState<number | null>(null);
  const [cooldown, setCooldown] = useState<number | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cooldownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [confirmConfig, setConfirmConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText?: string;
    variant?: 'danger' | 'warning' | 'info';
    isLoading?: boolean;
    onConfirm: () => void | Promise<void>;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const closeConfirm = () => {
    setConfirmConfig((prev) => ({ ...prev, isOpen: false, isLoading: false }));
  };

  useEffect(() => {
    if (stl) {
      setSelectedSTLId(stl.id);
    } else if (stls.length > 0 && !selectedSTLId) {
      setSelectedSTLId(stls[0].id);
    }
  }, [stl, stls, selectedSTLId]);

  const activeSTL = useMemo(
    () => stls.find((s) => s.id === selectedSTLId) || null,
    [stls, selectedSTLId]
  );

  const stlMembers = useMemo(() => {
    if (!selectedSTLId) return [];
    return members.filter((m) => m.stlId === selectedSTLId);
  }, [members, selectedSTLId]);

  const teamLeaders = useMemo(
    () => stlMembers.filter((m) => m.role === 'TEAM_LEADER'),
    [stlMembers]
  );

  const teamTrainers = useMemo(
    () => stlMembers.filter((m) => m.role === 'TEAM_TRAINER'),
    [stlMembers]
  );

  const dayRecordsMap = useMemo(() => {
    const map = new Map<string, Attendance>();
    if (!selectedSTLId || !selectedDate) return map;

    for (const record of attendance) {
      if (record.stlId === selectedSTLId && record.date === selectedDate) {
        map.set(record.memberId, record);
      }
    }
    return map;
  }, [attendance, selectedSTLId, selectedDate]);

  const isDayAlreadySaved = dayRecordsMap.size > 0;

  useEffect(() => {
    const nextDraft: Record<string, AttendanceStatus> = {};
    for (const member of stlMembers) {
      const existing = dayRecordsMap.get(member.id);
      nextDraft[member.id] = existing ? existing.status : 'PRESENT';
    }
    setAttendanceDraft(nextDraft);
    setAlertMsg(null);
  }, [selectedSTLId, selectedDate, dayRecordsMap, stlMembers]);

  const executeSave = async () => {
    if (!selectedSTLId || stlMembers.length === 0) return;

    try {
      setIsSaving(true);
      setAlertMsg(null);

      const inputs = stlMembers.map((m) => ({
        memberId: m.id,
        status: attendanceDraft[m.id] || 'PRESENT',
      }));

      const result = await saveBatchAttendance(
        selectedDate,
        selectedSTLId,
        inputs,
        settings.absentPenaltyAmount || 50,
        members,
        attendance
      );

      let msg = `Attendance saved for ${selectedDate}. (${result.savedCount} members recorded)`;
      if (result.penalizedCount > 0) {
        msg += ` (${result.penalizedCount} absent fines applied)`;
      }

      setAlertMsg({ type: 'success', text: msg });
      setTimeout(() => setAlertMsg(null), 5000);
      setCooldown(10);
    } catch (err) {
      console.error(err);
      setAlertMsg({ type: 'error', text: 'Failed to save attendance.' });
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (countdown === null) return;
    if (countdown > 0) {
      countdownTimerRef.current = setTimeout(() => {
        setCountdown((prev) => (prev !== null && prev > 0 ? prev - 1 : null));
      }, 1000);
      return () => {
        if (countdownTimerRef.current) clearTimeout(countdownTimerRef.current);
      };
    } else if (countdown === 0) {
      setCountdown(null);
      executeSave();
    }
  }, [countdown]);

  useEffect(() => {
    if (cooldown === null) return;
    if (cooldown > 0) {
      cooldownTimerRef.current = setTimeout(() => {
        setCooldown((prev) => (prev !== null && prev > 0 ? prev - 1 : null));
      }, 1000);
      return () => {
        if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
      };
    } else if (cooldown === 0) {
      setCooldown(null);
    }
  }, [cooldown]);

  useEffect(() => {
    return () => {
      if (countdownTimerRef.current) clearTimeout(countdownTimerRef.current);
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
    };
  }, []);

  if (!isOpen) return null;

  const shiftDate = (days: number) => {
    const current = new Date(selectedDate + 'T00:00:00');
    current.setDate(current.getDate() + days);
    const y = current.getFullYear();
    const m = String(current.getMonth() + 1).padStart(2, '0');
    const d = String(current.getDate()).padStart(2, '0');
    setSelectedDate(`${y}-${m}-${d}`);
  };

  const handleStatusChange = (memberId: string, status: AttendanceStatus) => {
    setAttendanceDraft((prev) => ({
      ...prev,
      [memberId]: status,
    }));
  };

  const handleMarkAll = (status: AttendanceStatus) => {
    const nextDraft: Record<string, AttendanceStatus> = {};
    for (const member of stlMembers) {
      nextDraft[member.id] = status;
    }
    setAttendanceDraft(nextDraft);
  };

  const handleInitiateSave = () => {
    if (!selectedSTLId || stlMembers.length === 0 || isSaving || cooldown !== null) return;
    if (countdownTimerRef.current) clearTimeout(countdownTimerRef.current);
    setCountdown(10);
  };

  const handleCancelSave = () => {
    if (countdownTimerRef.current) clearTimeout(countdownTimerRef.current);
    setCountdown(null);
    setAlertMsg({ type: 'error', text: 'Attendance save was cancelled.' });
    setTimeout(() => setAlertMsg(null), 3000);
  };

  const handleConfirmSaveNow = () => {
    if (countdownTimerRef.current) clearTimeout(countdownTimerRef.current);
    setCountdown(null);
    executeSave();
  };

  const handleDeleteDayAttendance = () => {
    if (!selectedSTLId || !isDayAlreadySaved) return;

    setConfirmConfig({
      isOpen: true,
      title: `Delete Full Day Attendance (${selectedDate})`,
      message: `Are you sure you want to permanently delete all attendance records for ${selectedDate} under ${
        activeSTL?.name || 'this STL'
      }?\n\nAny deducted absent fines will be automatically refunded to member wallets.`,
      confirmText: 'Delete Full Day Attendance',
      variant: 'danger',
      onConfirm: async () => {
        try {
          setConfirmConfig((prev) => ({ ...prev, isLoading: true }));
          setIsDeleting(true);
          setAlertMsg(null);

          const res = await deleteDayAttendanceForSTL(
            selectedDate,
            selectedSTLId,
            members,
            attendance
          );
          setAlertMsg({
            type: 'success',
            text: `Full day attendance for ${selectedDate} deleted (${res.deletedCount} records removed, ${res.refundedCount} fines refunded).`,
          });
          setTimeout(() => setAlertMsg(null), 6000);
          closeConfirm();
        } catch (err) {
          console.error(err);
          setAlertMsg({ type: 'error', text: 'Failed to delete day attendance.' });
          closeConfirm();
        } finally {
          setIsDeleting(false);
        }
      },
    });
  };

  const renderMemberSection = (title: string, prefix: 'TL' | 'TT', list: Member[]) => {
    if (list.length === 0) return null;

    return (
      <div className="space-y-2">
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1.5">
          {title} <span className="font-mono tabular-nums">({list.length})</span>
        </h4>
        <div className="border border-slate-200 rounded-md divide-y divide-slate-200 overflow-hidden">
          {list.map((member) => {
            const status = attendanceDraft[member.id] || 'PRESENT';
            const cleanName = member.name.replace(/^(TL|TT)[\s.:-]*/i, '').trim();

            return (
              <div
                key={member.id}
                className="bg-white px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0">
                  <span className="font-mono text-[11px] font-semibold text-slate-500 mr-1.5">
                    {prefix}
                  </span>
                  <span className="font-semibold text-xs sm:text-sm text-slate-900">
                    {cleanName}
                  </span>
                </div>

                <div className="grid grid-cols-3 rounded-md border border-slate-200 overflow-hidden bg-slate-50 divide-x divide-slate-200 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleStatusChange(member.id, 'PRESENT')}
                    className={`min-h-[36px] px-3 text-xs font-medium transition-colors flex items-center justify-center gap-1 ${
                      status === 'PRESENT'
                        ? 'bg-emerald-700 text-white'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Present</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusChange(member.id, 'ABSENT')}
                    className={`min-h-[36px] px-3 text-xs font-medium transition-colors flex items-center justify-center gap-1 ${
                      status === 'ABSENT'
                        ? 'bg-rose-700 text-white'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    <XCircle className="w-3 h-3" />
                    <span>Absent</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusChange(member.id, 'LEAVE')}
                    className={`min-h-[36px] px-3 text-xs font-medium transition-colors flex items-center justify-center gap-1 ${
                      status === 'LEAVE'
                        ? 'bg-amber-700 text-white'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                    <span>Leave</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs">
      <ConfirmModal
        isOpen={confirmConfig.isOpen}
        title={confirmConfig.title}
        message={confirmConfig.message}
        confirmText={confirmConfig.confirmText}
        variant={confirmConfig.variant}
        isLoading={confirmConfig.isLoading}
        onConfirm={confirmConfig.onConfirm}
        onClose={closeConfirm}
      />

      <div className="bg-white border border-slate-200 rounded-lg shadow-xl max-w-3xl w-full max-h-[92vh] flex flex-col text-slate-900 overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Admin Override Controller
            </p>
            <h3 className="font-display text-base font-bold text-slate-900">
              STL Daily Attendance Management
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-200/60 transition-colors shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter & Date Toolbar */}
        <div className="p-4 sm:p-5 bg-white border-b border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="stlSelect" className="text-xs font-semibold text-slate-700 shrink-0">
                STL Unit:
              </label>
              <select
                id="stlSelect"
                value={selectedSTLId}
                onChange={(e) => setSelectedSTLId(e.target.value)}
                className="bg-white border border-slate-300 text-slate-900 text-xs font-medium rounded-md px-3 min-h-[38px] focus:outline-none focus:border-[#0F294A]"
              >
                {stls.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center bg-slate-50 border border-slate-200 rounded-md">
              <button
                type="button"
                onClick={() => shiftDate(-1)}
                className="min-h-[38px] px-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-l-md"
                title="Previous Day"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1.5 px-2">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                <input
                  type="date"
                  min="2024-01-01"
                  max="2030-12-31"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent font-mono text-xs font-medium text-slate-900 tabular-nums focus:outline-none cursor-pointer"
                />
              </div>

              <button
                type="button"
                onClick={() => shiftDate(1)}
                className="min-h-[38px] px-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                title="Next Day"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setSelectedDate(getTodayString())}
                className={`min-h-[38px] px-2.5 text-xs font-medium border-l border-slate-200 rounded-r-md transition-colors ${
                  selectedDate === getTodayString()
                    ? 'bg-[#0F294A] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Today
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-md bg-slate-50 border border-slate-200 text-xs">
            <div>
              {isDayAlreadySaved ? (
                <span className="flex items-center gap-1.5 text-emerald-700 font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    Attendance submitted for <strong className="font-mono">{selectedDate}</strong> (
                    {dayRecordsMap.size} records)
                  </span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-amber-700 font-medium">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>No attendance submitted yet for {selectedDate}</span>
                </span>
              )}
            </div>

            {isDayAlreadySaved && (
              <button
                type="button"
                onClick={handleDeleteDayAttendance}
                disabled={isDeleting}
                className="min-h-[36px] px-3 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeleting ? 'Deleting...' : 'Delete Full Day Attendance'}</span>
              </button>
            )}
          </div>

          {alertMsg && (
            <div
              className={`px-3.5 py-2.5 rounded-md text-xs font-medium flex items-center gap-2 border ${
                alertMsg.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {alertMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{alertMsg.text}</span>
            </div>
          )}
        </div>

        {/* Member List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {stlMembers.length === 0 ? (
            <div className="text-center py-12 bg-slate-50 rounded-md border border-slate-200 p-6">
              <Users className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-900">
                No Team Members Assigned to This STL
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Assign Team Leaders or Trainers to this unit to manage attendance.
              </p>
            </div>
          ) : (
            <>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handleMarkAll('PRESENT')}
                  className="min-h-[36px] px-3 rounded-md bg-white text-slate-800 border border-slate-300 text-xs font-medium hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Mark All Present</span>
                </button>
              </div>

              {renderMemberSection('Team Leaders', 'TL', teamLeaders)}
              {renderMemberSection('Team Trainers', 'TT', teamTrainers)}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3 flex-wrap">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-4 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 transition-colors"
          >
            Close
          </button>

          <div className="flex items-center gap-2.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 rounded-md text-xs font-mono font-semibold text-slate-800 tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>{selectedDate}</span>
            </div>

            {countdown !== null ? (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleCancelSave}
                  className="min-h-[38px] px-3 rounded-md border border-rose-300 bg-rose-50 hover:bg-rose-100 font-semibold text-xs text-rose-700 transition-colors inline-flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>

                <button
                  type="button"
                  onClick={handleConfirmSaveNow}
                  className="min-h-[38px] px-4 rounded-md bg-emerald-700 hover:bg-emerald-800 font-semibold text-xs text-white transition-colors inline-flex items-center gap-1.5 tabular-nums"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Now ({countdown}s)</span>
                </button>
              </div>
            ) : cooldown !== null ? (
              <button
                type="button"
                disabled
                className="min-h-[38px] px-4 rounded-md bg-slate-100 border border-slate-200 font-medium text-xs text-slate-500 inline-flex items-center gap-1.5 cursor-not-allowed tabular-nums"
              >
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>Saved · Wait {cooldown}s</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleInitiateSave}
                disabled={isSaving || stlMembers.length === 0}
                className="min-h-[38px] px-5 rounded-md bg-[#0F294A] hover:bg-[#1E3A5F] font-semibold text-xs text-white transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSaving ? 'Saving...' : 'Save'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
