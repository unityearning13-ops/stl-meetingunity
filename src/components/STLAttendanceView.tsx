import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  Save,
  Check,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  FileSpreadsheet,
  RotateCcw,
  Eye,
  X,
  AlertCircle,
  Users,
  Plus,
  Trash2,
  Edit2,
} from 'lucide-react';
import {
  STL,
  Member,
  Attendance,
  AttendanceStatus,
  SystemSettings,
  AuthSession,
  MemberRole,
} from '../types';
import {
  saveBatchAttendance,
  deleteDayAttendanceForSTL,
  deleteMember,
  AttendanceInput,
} from '../services/firestoreService';
import { MemberDetailModal } from './MemberDetailModal';
import { MonthlySheetView } from './MonthlySheetView';
import { ConfirmModal } from './ConfirmModal';
import { MemberModal } from './MemberModal';

interface STLAttendanceViewProps {
  session: AuthSession | null;
  stls: STL[];
  members: Member[];
  attendance: Attendance[];
  settings: SystemSettings;
  onOpenLogin: (role: 'ADMIN' | 'STL') => void;
  onOpenMemberDetail: (member: Member) => void;
  onLogout?: () => void;
}

export const STLAttendanceView: React.FC<STLAttendanceViewProps> = ({
  session,
  stls,
  members,
  attendance,
  settings,
}) => {
  const getTodayString = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [selectedDate, setSelectedDate] = useState<string>(getTodayString());
  const [selectedSTLId, setSelectedSTLId] = useState<string>(
    session?.role === 'STL' && session.stl ? session.stl.id : ''
  );
  const [attendanceDraft, setAttendanceDraft] = useState<Record<string, AttendanceStatus>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isClearingDay, setIsClearingDay] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [saveErrorMsg, setSaveErrorMsg] = useState<string | null>(null);
  const [inspectedMember, setInspectedMember] = useState<Member | null>(null);
  const [viewMode, setViewMode] = useState<'DAILY' | 'SHEET' | 'MANAGE'>('DAILY');

  // Team creation/edit modal states (for STL portal)
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [memberModalRole, setMemberModalRole] = useState<MemberRole>('TEAM_LEADER');
  const [memberToEdit, setMemberToEdit] = useState<Member | null>(null);

  // 10-Second Pending Countdown & 10-Second Post-Save Cooldown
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

  // STLs manageable in the current session (strictly own unit for STL login)
  const manageableSTLs = useMemo(() => {
    if (session?.role === 'ADMIN') return stls;
    if (session?.role === 'STL' && session.stl) {
      const own = stls.find((s) => s.id === session.stl!.id) || session.stl;
      return [own];
    }
    return stls;
  }, [session, stls]);

  useEffect(() => {
    if (session?.role === 'STL' && session.stl) {
      if (selectedSTLId !== session.stl.id) {
        setSelectedSTLId(session.stl.id);
      }
    } else if (!selectedSTLId && stls.length > 0) {
      setSelectedSTLId(stls[0].id);
    }
  }, [session, stls, selectedSTLId]);

  const activeSTL = useMemo(() => {
    return (
      manageableSTLs.find((s) => s.id === selectedSTLId) ||
      stls.find((s) => s.id === selectedSTLId) ||
      null
    );
  }, [manageableSTLs, stls, selectedSTLId]);

  const stlMembers = useMemo(() => {
    if (!selectedSTLId) return [];
    return members.filter((m) => m.stlId === selectedSTLId);
  }, [members, selectedSTLId]);

  const teamLeaders = useMemo(() => {
    return stlMembers.filter((m) => m.role === 'TEAM_LEADER');
  }, [stlMembers]);

  const teamTrainers = useMemo(() => {
    return stlMembers.filter((m) => m.role === 'TEAM_TRAINER');
  }, [stlMembers]);

  const dayRecordsMap = useMemo(() => {
    const map = new Map<string, Attendance>();
    attendance.forEach((a) => {
      if (a.date === selectedDate && a.stlId === selectedSTLId) {
        map.set(a.memberId, a);
      }
    });
    return map;
  }, [attendance, selectedDate, selectedSTLId]);

  const isDayAlreadySaved = dayRecordsMap.size > 0;

  useEffect(() => {
    const newDraft: Record<string, AttendanceStatus> = {};
    stlMembers.forEach((member) => {
      const match = dayRecordsMap.get(member.id);
      newDraft[member.id] = match ? match.status : 'PRESENT';
    });
    setAttendanceDraft(newDraft);
  }, [selectedDate, selectedSTLId, stlMembers, dayRecordsMap]);

  const getMonthlyStats = (memberId: string) => {
    const monthPrefix = selectedDate.substring(0, 7);
    const monthlyRecords = attendance.filter(
      (a) => a.memberId === memberId && a.date.startsWith(monthPrefix)
    );
    const present = monthlyRecords.filter((a) => a.status === 'PRESENT').length;
    const absent = monthlyRecords.filter((a) => a.status === 'ABSENT').length;
    const leave = monthlyRecords.filter((a) => a.status === 'LEAVE').length;
    const totalFine = monthlyRecords
      .filter((a) => a.status === 'ABSENT')
      .reduce((sum, a) => sum + (a.penaltyDeducted || 0), 0);

    return { present, absent, leave, totalFine };
  };

  const handleStatusChange = (memberId: string, status: AttendanceStatus) => {
    setAttendanceDraft((prev) => ({
      ...prev,
      [memberId]: status,
    }));
  };

  const handleMarkAll = (status: AttendanceStatus) => {
    const newDraft: Record<string, AttendanceStatus> = {};
    stlMembers.forEach((m) => {
      newDraft[m.id] = status;
    });
    setAttendanceDraft(newDraft);
  };

  const shiftDate = (daysDelta: number) => {
    const current = new Date(selectedDate + 'T00:00:00');
    current.setDate(current.getDate() + daysDelta);
    const year = current.getFullYear();
    const month = String(current.getMonth() + 1).padStart(2, '0');
    const day = String(current.getDate()).padStart(2, '0');
    setSelectedDate(`${year}-${month}-${day}`);
  };

  const executeSave = async () => {
    if (!selectedSTLId || stlMembers.length === 0) return;

    try {
      setIsSaving(true);
      setSaveErrorMsg(null);
      const inputs: AttendanceInput[] = stlMembers.map((m) => ({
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

      setSaveSuccessMsg(`Attendance recorded (${result.savedCount} members saved).`);
      setTimeout(() => setSaveSuccessMsg(null), 4000);
      setCooldown(10);
    } catch (err) {
      console.error(err);
      setSaveErrorMsg('Unable to save attendance. Please verify your connection and retry.');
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

  const handleInitiateSave = () => {
    if (!selectedSTLId || stlMembers.length === 0 || isSaving || cooldown !== null) return;
    if (countdownTimerRef.current) clearTimeout(countdownTimerRef.current);
    setSaveErrorMsg(null);
    setCountdown(10);
  };

  const handleCancelSave = () => {
    if (countdownTimerRef.current) clearTimeout(countdownTimerRef.current);
    setCountdown(null);
    setSaveSuccessMsg('Attendance submission cancelled.');
    setTimeout(() => setSaveSuccessMsg(null), 3000);
  };

  const handleConfirmSaveNow = () => {
    if (countdownTimerRef.current) clearTimeout(countdownTimerRef.current);
    setCountdown(null);
    executeSave();
  };

  const handleClearDayAttendance = () => {
    if (!selectedSTLId || !isDayAlreadySaved) return;

    setConfirmConfig({
      isOpen: true,
      title: `Reset Day Attendance (${selectedDate})`,
      message: `Are you sure you want to delete and reset all attendance for ${selectedDate} under this STL?\n\nAny deducted absent fines will be refunded automatically to member wallets.`,
      confirmText: 'Reset Day Attendance',
      variant: 'danger',
      onConfirm: async () => {
        try {
          setConfirmConfig((prev) => ({ ...prev, isLoading: true }));
          setIsClearingDay(true);
          const res = await deleteDayAttendanceForSTL(
            selectedDate,
            selectedSTLId,
            members,
            attendance
          );
          setSaveSuccessMsg(
            `Attendance for ${selectedDate} cleared (${res.deletedCount} records removed, ${res.refundedCount} fines refunded).`
          );
          setTimeout(() => setSaveSuccessMsg(null), 5000);
          closeConfirm();
        } catch (err) {
          console.error(err);
          setSaveErrorMsg('Failed to clear day attendance.');
          closeConfirm();
        } finally {
          setIsClearingDay(false);
        }
      },
    });
  };

  const handleDeleteMemberFromSTL = (member: Member) => {
    const cleanName = member.name.replace(/^(TL|TT)[\s.:-]*/i, '').trim();
    const roleLabel = member.role === 'TEAM_LEADER' ? 'Team Leader' : 'Team Trainer';

    setConfirmConfig({
      isOpen: true,
      title: `Delete ${roleLabel} "${cleanName}"`,
      message: `Are you sure you want to delete "${cleanName}" from your STL roster?\n\nThis removes the member account and their attendance logs from both STL and Admin portals. You can add them again anytime.`,
      confirmText: 'Delete Account',
      variant: 'danger',
      onConfirm: async () => {
        try {
          setConfirmConfig((prev) => ({ ...prev, isLoading: true }));
          setSaveErrorMsg(null);
          await deleteMember(member.id);
          setSaveSuccessMsg(`${roleLabel} "${cleanName}" has been deleted and synced with Admin.`);
          setTimeout(() => setSaveSuccessMsg(null), 4000);
          closeConfirm();
        } catch (err) {
          console.error(err);
          setSaveErrorMsg(`Failed to delete ${roleLabel}. Please try again.`);
          closeConfirm();
        }
      },
    });
  };

  const openAddMemberModal = (role: MemberRole) => {
    setMemberModalRole(role);
    setMemberToEdit(null);
    setMemberModalOpen(true);
  };

  const renderMemberSection = (
    title: string,
    prefix: 'TL' | 'TT',
    list: Member[]
  ) => {
    if (list.length === 0) return null;

    return (
      <section className="space-y-2.5">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
            {title}{' '}
            <span className="font-mono text-slate-500 tabular-nums">({list.length})</span>
          </h3>
          <span className="text-xs text-slate-500 hidden sm:inline">
            Select a member name or Logs to inspect monthly history
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden divide-y divide-slate-200">
          <div className="hidden md:grid md:grid-cols-12 gap-3 px-4 py-2.5 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <div className="col-span-1">#</div>
            <div className="col-span-4">Member</div>
            <div className="col-span-2">Monthly Summary</div>
            <div className="col-span-4">Session Status</div>
            <div className="col-span-1 text-right">Logs</div>
          </div>

          {list.map((member, idx) => {
            const status = attendanceDraft[member.id] || 'PRESENT';
            const stats = getMonthlyStats(member.id);
            const cleanName = member.name.replace(/^(TL|TT)[\s.:-]*/i, '').trim();

            return (
              <div
                key={member.id}
                className="px-4 py-3 hover:bg-slate-50/70 transition-colors grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
              >
                <div className="hidden md:block md:col-span-1 font-mono text-xs text-slate-500 tabular-nums">
                  {String(idx + 1).padStart(2, '0')}
                </div>

                <div className="md:col-span-4 flex items-center justify-between md:justify-start gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setInspectedMember(member)}
                    className="text-left min-w-0 group flex items-baseline gap-2"
                    title="Inspect member monthly logs"
                  >
                    <span className="md:hidden font-mono text-xs text-slate-400 tabular-nums shrink-0">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-slate-500 shrink-0">
                      {prefix}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 group-hover:text-[#0F294A] truncate">
                      {cleanName}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setInspectedMember(member)}
                    className="md:hidden inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-100 shrink-0 min-h-[36px]"
                  >
                    <Eye className="w-3.5 h-3.5 text-slate-500" />
                    <span>Details</span>
                  </button>
                </div>

                <div className="md:col-span-2 flex items-center gap-2 text-xs font-mono tabular-nums text-slate-600">
                  <span className="text-emerald-700 font-medium">{stats.present}P</span>
                  <span className="text-slate-300">·</span>
                  <span className="text-rose-700 font-medium">{stats.absent}A</span>
                  <span className="text-slate-300">·</span>
                  <span className="text-amber-700 font-medium">{stats.leave}L</span>
                  {stats.totalFine > 0 && (
                    <>
                      <span className="text-slate-300">·</span>
                      <span className="text-rose-700 font-semibold">Fine {stats.totalFine}</span>
                    </>
                  )}
                </div>

                <div className="md:col-span-4 grid grid-cols-3 rounded-md border border-slate-200 overflow-hidden bg-slate-50 divide-x divide-slate-200">
                  <button
                    type="button"
                    onClick={() => handleStatusChange(member.id, 'PRESENT')}
                    className={`min-h-[40px] px-2 text-xs font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      status === 'PRESENT'
                        ? 'bg-emerald-700 text-white'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Present</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleStatusChange(member.id, 'ABSENT')}
                    className={`min-h-[40px] px-2 text-xs font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      status === 'ABSENT'
                        ? 'bg-rose-700 text-white'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    <XCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Absent</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleStatusChange(member.id, 'LEAVE')}
                    className={`min-h-[40px] px-2 text-xs font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      status === 'LEAVE'
                        ? 'bg-amber-700 text-white'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>Leave</span>
                  </button>
                </div>

                <div className="hidden md:flex md:col-span-1 justify-end">
                  <button
                    type="button"
                    onClick={() => setInspectedMember(member)}
                    className="min-h-[36px] px-2.5 text-xs font-medium text-slate-700 hover:text-[#0F294A] border border-slate-200 bg-white hover:bg-slate-50 rounded-md inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                    title="View detailed attendance logs"
                  >
                    <Eye className="w-3.5 h-3.5 text-slate-500" />
                    <span>Logs</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  const renderManageMemberTable = (
    title: string,
    role: MemberRole,
    prefix: 'TL' | 'TT',
    list: Member[]
  ) => (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-800">
            {title}
          </h3>
          <span className="font-mono text-xs text-slate-500 tabular-nums">({list.length})</span>
        </div>
        <button
          type="button"
          onClick={() => openAddMemberModal(role)}
          className="min-h-[34px] px-3 rounded-md bg-[#0F294A] hover:bg-[#1E3A5F] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add {role === 'TEAM_LEADER' ? 'Leader' : 'Trainer'}</span>
        </button>
      </div>

      {list.length === 0 ? (
        <div className="text-center py-10 px-4">
          <p className="text-xs text-slate-500">
            No {title.toLowerCase()} added under {activeSTL?.name || 'this STL'} yet.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-white text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pl-4 pr-2 w-10">#</th>
                <th className="py-2.5 px-3">Member</th>
                <th className="py-2.5 px-3">Phone</th>
                <th className="py-2.5 px-3 text-center">Monthly (P / A / L)</th>
                <th className="py-2.5 px-3 text-right">Wallet</th>
                <th className="py-2.5 pl-3 pr-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {list.map((member, idx) => {
                const stats = getMonthlyStats(member.id);
                const cleanName = member.name.replace(/^(TL|TT)[\s.:-]*/i, '').trim();

                return (
                  <tr key={member.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 pl-4 pr-2 font-mono text-slate-500 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => setInspectedMember(member)}
                        className="font-semibold text-slate-900 hover:text-[#0F294A] hover:underline text-left"
                      >
                        <span className="font-mono text-[11px] text-slate-500 mr-1.5">
                          {prefix}
                        </span>
                        {cleanName}
                      </button>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-600 tabular-nums">
                      {member.phone || '—'}
                    </td>
                    <td className="py-3 px-3 text-center font-mono tabular-nums whitespace-nowrap">
                      <span className="text-emerald-700 font-medium">{stats.present}</span>
                      <span className="text-slate-300 mx-1">/</span>
                      <span className="text-rose-700 font-medium">{stats.absent}</span>
                      <span className="text-slate-300 mx-1">/</span>
                      <span className="text-amber-700 font-medium">{stats.leave}</span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      BDT {member.balance.toLocaleString()}
                    </td>
                    <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setInspectedMember(member)}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-slate-600 hover:text-[#0F294A] hover:bg-slate-100 transition-colors"
                          title="Inspect Logs"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMemberModalRole(role);
                            setMemberToEdit(member);
                            setMemberModalOpen(true);
                          }}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                          title="Edit Member"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMemberFromSTL(member)}
                          className="min-h-[36px] px-2.5 inline-flex items-center justify-center gap-1 rounded-md text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-medium transition-colors"
                          title="Delete Account"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 pb-28 space-y-5">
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

      {inspectedMember && (
        <MemberDetailModal
          member={inspectedMember}
          stl={activeSTL || undefined}
          allAttendance={attendance}
          transactions={[]}
          onClose={() => setInspectedMember(null)}
        />
      )}

      {memberModalOpen && (
        <MemberModal
          isOpen={memberModalOpen}
          memberToEdit={memberToEdit}
          targetRole={memberModalRole}
          stls={
            session?.role === 'STL' && activeSTL
              ? [activeSTL]
              : manageableSTLs
          }
          defaultStlId={
            session?.role === 'STL' && session.stl
              ? session.stl.id
              : selectedSTLId
          }
          onClose={() => {
            setMemberModalOpen(false);
            setMemberToEdit(null);
          }}
          onSaved={() => {
            setSaveSuccessMsg(
              memberToEdit
                ? 'Member updated and synchronized with Admin Console.'
                : `${
                    memberModalRole === 'TEAM_LEADER' ? 'Team Leader' : 'Team Trainer'
                  } added and synchronized with Admin Console.`
            );
            setTimeout(() => setSaveSuccessMsg(null), 4000);
          }}
        />
      )}

      {/* Top Register Header */}
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-4 sm:px-6 sm:py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Meeting Attendance &amp; Roster Portal
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {activeSTL ? activeSTL.name : 'Attendance Portal'}
          </h2>
          <p className="text-xs text-slate-600">
            {activeSTL ? (
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>
                  Phone:{' '}
                  <strong className="font-mono font-semibold text-slate-900 tabular-nums">
                    {activeSTL.phone}
                  </strong>
                </span>
                <span className="text-slate-300">·</span>
                <span className="font-medium text-slate-800 tabular-nums">
                  {teamLeaders.length} Team Leaders
                </span>
                <span className="text-slate-300">·</span>
                <span className="font-medium text-slate-800 tabular-nums">
                  {teamTrainers.length} Team Trainers
                </span>
              </span>
            ) : (
              'Select an STL unit to record attendance'
            )}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
          {manageableSTLs.length > 1 && (
            <select
              value={selectedSTLId}
              onChange={(e) => setSelectedSTLId(e.target.value)}
              className="bg-white border border-slate-300 text-slate-900 text-xs font-medium rounded-md px-3 min-h-[40px] focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20 focus:border-[#0F294A] w-full sm:w-auto"
            >
              {manageableSTLs.map((s) => (
                <option key={s.id} value={s.id}>
                  {session?.role === 'STL' && s.id === session.stl?.id
                    ? `My STL: ${s.name}`
                    : `STL: ${s.name}`}
                </option>
              ))}
            </select>
          )}

          <div className="inline-flex items-center bg-slate-100 p-1 rounded-md border border-slate-200 text-xs w-full sm:w-auto overflow-x-auto">
            <button
              type="button"
              onClick={() => setViewMode('DAILY')}
              className={`flex-1 sm:flex-none px-3.5 min-h-[36px] rounded font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                viewMode === 'DAILY'
                  ? 'bg-[#0F294A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Daily Marking</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('SHEET')}
              className={`flex-1 sm:flex-none px-3.5 min-h-[36px] rounded font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                viewMode === 'SHEET'
                  ? 'bg-[#0F294A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Monthly Sheet</span>
            </button>

            {session?.role === 'STL' && (
              <button
                type="button"
                onClick={() => setViewMode('MANAGE')}
                className={`flex-1 sm:flex-none px-3.5 min-h-[36px] rounded font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  viewMode === 'MANAGE'
                    ? 'bg-[#0F294A] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Manage Team</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {saveSuccessMsg && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {saveErrorMsg && (
        <div className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
            <span>{saveErrorMsg}</span>
          </span>
          <button
            type="button"
            onClick={() => setSaveErrorMsg(null)}
            className="text-rose-700 hover:text-rose-900 p-1"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {viewMode === 'SHEET' ? (
        <MonthlySheetView
          members={stlMembers}
          attendance={attendance}
          activeSTL={activeSTL}
          onInspectMember={(m) => setInspectedMember(m)}
          isAdmin={session?.role === 'ADMIN'}
        />
      ) : viewMode === 'MANAGE' && session?.role === 'STL' ? (
        <div className="space-y-5">
          {/* Team Creation Toolbar */}
          <div className="bg-white border border-slate-200 rounded-lg px-4 py-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 tracking-tight">
                Team Management
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Add, edit, or delete Team Leaders and Team Trainers directly under{' '}
                <strong className="text-slate-800">{activeSTL?.name}</strong>. Changes synchronize with Admin immediately.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openAddMemberModal('TEAM_LEADER')}
                className="min-h-[40px] px-3.5 rounded-md bg-[#0F294A] hover:bg-[#1E3A5F] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Add Team Leader</span>
              </button>

              <button
                type="button"
                onClick={() => openAddMemberModal('TEAM_TRAINER')}
                className="min-h-[40px] px-3.5 rounded-md bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Add Team Trainer</span>
              </button>
            </div>
          </div>

          {renderManageMemberTable('Team Leaders', 'TEAM_LEADER', 'TL', teamLeaders)}
          {renderManageMemberTable('Team Trainers', 'TEAM_TRAINER', 'TT', teamTrainers)}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Date Selector & Quick Actions */}
          <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <span className="text-xs font-medium text-slate-600 hidden sm:inline">
                Meeting Date:
              </span>
              <div className="flex items-center bg-slate-50 border border-slate-200 rounded-md flex-1 sm:flex-none justify-between sm:justify-start">
                <button
                  type="button"
                  onClick={() => shiftDate(-1)}
                  className="min-h-[40px] px-2.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-l-md transition-colors"
                  title="Previous Date"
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
                    className="bg-transparent font-mono text-xs sm:text-sm font-medium text-slate-900 tabular-nums focus:outline-none cursor-pointer"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => shiftDate(1)}
                  className="min-h-[40px] px-2.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-r-md transition-colors"
                  title="Next Date"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSelectedDate(getTodayString())}
                className={`min-h-[40px] px-3.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                  selectedDate === getTodayString()
                    ? 'bg-[#0F294A] text-white border-[#0F294A]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Today
              </button>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => handleMarkAll('PRESENT')}
                className="flex-1 sm:flex-none min-h-[40px] px-3.5 text-xs font-medium rounded-md bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                <span>Mark All Present</span>
              </button>

              {session?.role === 'ADMIN' && isDayAlreadySaved && (
                <button
                  type="button"
                  onClick={handleClearDayAttendance}
                  disabled={isClearingDay}
                  className="min-h-[40px] px-3.5 text-xs font-medium rounded-md bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  title="Delete all attendance for this date and refund any fines"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {stlMembers.length === 0 && (
            <div className="text-center py-14 bg-white border border-slate-200 rounded-lg px-6 space-y-3">
              <UserCheck className="w-10 h-10 text-slate-400 mx-auto" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  No Members Assigned Under This STL
                </h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Add Team Leaders and Team Trainers under this unit to start marking daily attendance.
                </p>
              </div>
              {session?.role === 'STL' && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openAddMemberModal('TEAM_LEADER')}
                    className="min-h-[38px] px-3.5 rounded-md bg-[#0F294A] hover:bg-[#1E3A5F] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Team Leader</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openAddMemberModal('TEAM_TRAINER')}
                    className="min-h-[38px] px-3.5 rounded-md bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Team Trainer</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {renderMemberSection('Team Leaders', 'TL', teamLeaders)}
          {renderMemberSection('Team Trainers', 'TT', teamTrainers)}

          {/* Compact Sticky Submission Bar */}
          {stlMembers.length > 0 && (
            <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-sm border-t border-slate-200 px-4 py-2.5">
              <div className="max-w-6xl mx-auto flex items-center justify-between sm:justify-center gap-3 flex-wrap">
                <div className="inline-flex items-center gap-2 px-3 py-2 bg-slate-100 border border-slate-200 rounded-md text-xs font-medium text-slate-800 shrink-0">
                  <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span className="font-mono tabular-nums">{selectedDate}</span>
                </div>

                {countdown !== null ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleCancelSave}
                      className="min-h-[40px] px-4 rounded-md border border-rose-300 bg-rose-50 hover:bg-rose-100 font-medium text-xs text-rose-700 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Cancel</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleConfirmSaveNow}
                      className="min-h-[40px] px-5 rounded-md bg-emerald-700 hover:bg-emerald-800 font-semibold text-xs text-white transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap tabular-nums"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Now ({countdown}s)</span>
                    </button>
                  </div>
                ) : cooldown !== null ? (
                  <button
                    type="button"
                    disabled
                    className="min-h-[40px] px-5 rounded-md bg-slate-100 border border-slate-200 font-medium text-xs text-slate-500 inline-flex items-center justify-center gap-2 cursor-not-allowed tabular-nums whitespace-nowrap"
                  >
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>Saved · Next save in {cooldown}s</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleInitiateSave}
                    disabled={isSaving}
                    className="min-h-[40px] px-6 rounded-md bg-[#0F294A] hover:bg-[#1E3A5F] font-semibold text-xs text-white transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSaving ? 'Saving...' : 'Save Attendance'}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
