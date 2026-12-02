import React, { useState, useMemo } from 'react';
import {
  Users,
  ShieldCheck,
  Award,
  Plus,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Search,
  Wallet,
  CheckCircle2,
  History,
  CalendarCheck,
  Filter,
  FileText,
  AlertCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  STL,
  Member,
  Attendance,
  Transaction,
  SystemSettings,
  MemberRole,
} from '../types';
import {
  deleteSTL,
  deleteMember,
  updateSystemSettings,
  clearAllSystemData,
} from '../services/firestoreService';
import { STLModal } from './STLModal';
import { MemberModal } from './MemberModal';
import { BalanceModal } from './BalanceModal';
import { MemberDetailModal } from './MemberDetailModal';
import { MonthlySheetView } from './MonthlySheetView';
import { AdminSTLAttendanceModal } from './AdminSTLAttendanceModal';
import { ConfirmModal } from './ConfirmModal';

interface AdminDashboardProps {
  stls: STL[];
  members: Member[];
  attendance: Attendance[];
  transactions: Transaction[];
  settings: SystemSettings;
  activeTab: 'stls' | 'team_leaders' | 'team_trainers' | 'attendance' | 'sheet' | 'finances';
  setActiveTab: (
    tab: 'stls' | 'team_leaders' | 'team_trainers' | 'attendance' | 'sheet' | 'finances'
  ) => void;
  onViewAttendanceForSTL: (stlId: string) => void;
  onLogout: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  stls,
  members,
  attendance,
  transactions,
  settings,
  activeTab,
  setActiveTab,
}) => {
  const [stlModalOpen, setStlModalOpen] = useState(false);
  const [stlToEdit, setStlToEdit] = useState<STL | null>(null);

  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [memberToEdit, setMemberToEdit] = useState<Member | null>(null);
  const [memberModalRole, setMemberModalRole] = useState<MemberRole>('TEAM_LEADER');
  const [memberModalDefaultStlId, setMemberModalDefaultStlId] = useState<string | undefined>(undefined);

  const [balanceModalOpen, setBalanceModalOpen] = useState(false);
  const [memberForBalance, setMemberForBalance] = useState<Member | null>(null);

  const [inspectedMember, setInspectedMember] = useState<Member | null>(null);

  const [manageAttendanceSTL, setManageAttendanceSTL] = useState<STL | null>(null);
  const [manageAttendanceModalOpen, setManageAttendanceModalOpen] = useState(false);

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

  const [penaltyInput, setPenaltyInput] = useState<number>(settings.absentPenaltyAmount || 50);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [stlFilter, setStlFilter] = useState('ALL');
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  const [expandedStlIds, setExpandedStlIds] = useState<Record<string, boolean>>({});

  const [isResettingData, setIsResettingData] = useState(false);
  const [resetSuccessMsg, setResetSuccessMsg] = useState<string | null>(null);

  const togglePassword = (stlId: string) => {
    setVisiblePasswords((prev) => ({ ...prev, [stlId]: !prev[stlId] }));
  };

  const toggleStlExpand = (stlId: string) => {
    setExpandedStlIds((prev) => ({ ...prev, [stlId]: !prev[stlId] }));
  };

  const teamLeadersList = useMemo(
    () => members.filter((m) => m.role === 'TEAM_LEADER'),
    [members]
  );

  const teamTrainersList = useMemo(
    () => members.filter((m) => m.role === 'TEAM_TRAINER'),
    [members]
  );

  const financialMetrics = useMemo(() => {
    const totalBalance = members.reduce((sum, m) => sum + (m.balance || 0), 0);
    const today = new Date();
    const currentMonthPrefix = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    const monthlyFines = attendance
      .filter((a) => a.date.startsWith(currentMonthPrefix) && a.status === 'ABSENT')
      .reduce((sum, a) => sum + (a.penaltyDeducted || 0), 0);
    return { totalBalance, monthlyFines };
  }, [members, attendance]);

  const getMemberStats = (memberId: string) => {
    const today = new Date();
    const currentMonthStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    const monthlyRecords = attendance.filter(
      (a) => a.memberId === memberId && a.date.startsWith(currentMonthStr)
    );
    const present = monthlyRecords.filter((a) => a.status === 'PRESENT').length;
    const absent = monthlyRecords.filter((a) => a.status === 'ABSENT').length;
    const leave = monthlyRecords.filter((a) => a.status === 'LEAVE').length;
    const totalFine = monthlyRecords
      .filter((a) => a.status === 'ABSENT')
      .reduce((sum, a) => sum + (a.penaltyDeducted || 0), 0);

    return { present, absent, leave, totalFine };
  };

  const filteredTeamLeaders = useMemo(() => {
    return teamLeadersList.filter((m) => {
      if (stlFilter !== 'ALL' && m.stlId !== stlFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return m.name.toLowerCase().includes(q) || m.phone.includes(q);
      }
      return true;
    });
  }, [teamLeadersList, stlFilter, searchQuery]);

  const filteredTeamTrainers = useMemo(() => {
    return teamTrainersList.filter((m) => {
      if (stlFilter !== 'ALL' && m.stlId !== stlFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return m.name.toLowerCase().includes(q) || m.phone.includes(q);
      }
      return true;
    });
  }, [teamTrainersList, stlFilter, searchQuery]);

  const handleDeleteSTL = (stl: STL) => {
    const assignedMembers = members.filter((m) => m.stlId === stl.id);
    let msg = `Are you sure you want to delete Sub Team Leader "${stl.name}"?`;
    if (assignedMembers.length > 0) {
      msg += `\n\nNote: ${assignedMembers.length} member(s) assigned under this STL will also be deleted.`;
    }

    setConfirmConfig({
      isOpen: true,
      title: `Delete STL "${stl.name}"`,
      message: msg,
      confirmText: 'Delete STL',
      variant: 'danger',
      onConfirm: async () => {
        try {
          setConfirmConfig((prev) => ({ ...prev, isLoading: true }));
          await deleteSTL(
            stl.id,
            assignedMembers.map((m) => m.id)
          );
          closeConfirm();
        } catch (err) {
          console.error('Delete STL error:', err);
          closeConfirm();
        }
      },
    });
  };

  const handleDeleteMember = (m: Member) => {
    const cleanName = m.name.replace(/^(TL|TT)[\s.:-]*/i, '').trim();
    const roleLabel = m.role === 'TEAM_LEADER' ? 'Team Leader' : 'Team Trainer';

    setConfirmConfig({
      isOpen: true,
      title: `Delete ${roleLabel} "${cleanName}"`,
      message: `Are you sure you want to delete "${cleanName}"?\n\nThis will permanently delete their profile and associated attendance logs.`,
      confirmText: 'Delete Member',
      variant: 'danger',
      onConfirm: async () => {
        try {
          setConfirmConfig((prev) => ({ ...prev, isLoading: true }));
          await deleteMember(m.id);
          closeConfirm();
        } catch (err) {
          console.error('Delete member error:', err);
          closeConfirm();
        }
      },
    });
  };

  const handleMasterClearAllData = () => {
    setConfirmConfig({
      isOpen: true,
      title: 'Master System Reset (All Clear)',
      message:
        'CRITICAL WARNING: Are you sure you want to perform a MASTER RESET?\n\nThis will permanently delete ALL attendance records, clear transaction logs, and reset all member wallet balances to 0 BDT.\n\nThis action CANNOT be undone.',
      confirmText: 'Reset All System Data',
      variant: 'danger',
      onConfirm: async () => {
        try {
          setConfirmConfig((prev) => ({ ...prev, isLoading: true }));
          setIsResettingData(true);
          await clearAllSystemData();
          setResetSuccessMsg(
            'All attendance records, transaction logs, and member wallet balances have been reset to 0 BDT.'
          );
          setTimeout(() => setResetSuccessMsg(null), 7000);
          closeConfirm();
        } catch (err) {
          console.error(err);
          closeConfirm();
        } finally {
          setIsResettingData(false);
        }
      },
    });
  };

  const handleSavePenalty = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSavingSettings(true);
      setSettingsError(null);
      await updateSystemSettings({ absentPenaltyAmount: Number(penaltyInput) || 50 });
      setSettingsSuccess(true);
      setTimeout(() => setSettingsSuccess(false), 4000);
    } catch (err) {
      console.error(err);
      setSettingsError('Failed to update penalty rate. Please retry.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleExportAdminPDF = () => {
    const doc = new jsPDF();
    const today = new Date();
    const tableData: Array<Array<string | number>> = [];
    const headers = [['SN', 'Designation', 'Member Name', 'P', 'A', 'L', 'Fine (BDT)']];

    const allMembers = [
      ...members.filter((m) => m.role === 'TEAM_LEADER'),
      ...members.filter((m) => m.role === 'TEAM_TRAINER'),
    ];

    allMembers.forEach((m, i) => {
      const stats = getMemberStats(m.id);
      tableData.push([
        i + 1,
        m.role === 'TEAM_LEADER' ? 'Team Leader' : 'Team Trainer',
        m.name,
        stats.present,
        stats.absent,
        stats.leave,
        stats.totalFine || 0,
      ]);
    });

    doc.setFontSize(13);
    doc.text('Unity Earning E-Learning Platform', 14, 14);
    doc.setFontSize(10);
    doc.text(
      `Attendance Summary Report | Date: ${new Date().toLocaleDateString()} | Month: ${today.toLocaleString(
        'default',
        { month: 'long', year: 'numeric' }
      )}`,
      14,
      21
    );

    autoTable(doc, {
      head: headers,
      body: tableData,
      startY: 28,
      theme: 'grid',
      headStyles: { fillColor: [15, 41, 74], textColor: 255, fontStyle: 'bold' },
      styles: { fontSize: 9, cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        3: { cellWidth: 12, halign: 'center' },
        4: { cellWidth: 12, halign: 'center' },
        5: { cellWidth: 12, halign: 'center' },
        6: { halign: 'center' },
      },
    });

    doc.save(`Attendance_Report_${today.toISOString().split('T')[0]}.pdf`);
  };

  const mobileTabs: Array<{
    id: 'stls' | 'team_leaders' | 'team_trainers' | 'attendance' | 'sheet' | 'finances';
    label: string;
  }> = [
    { id: 'stls', label: `STLs (${stls.length})` },
    { id: 'team_leaders', label: 'Leaders' },
    { id: 'team_trainers', label: 'Trainers' },
    { id: 'attendance', label: 'Attendance' },
    { id: 'sheet', label: 'Monthly Sheet' },
    { id: 'finances', label: 'Fines & Wallets' },
  ];

  const renderRosterTable = (
    list: Member[],
    role: MemberRole,
    emptyTitle: string,
    emptyDesc: string,
    addLabel: string
  ) => {
    if (list.length === 0) {
      return (
        <div className="text-center py-14 bg-white border border-slate-200 rounded-lg px-6">
          {role === 'TEAM_LEADER' ? (
            <Users className="w-10 h-10 text-slate-400 mx-auto mb-2.5" />
          ) : (
            <Award className="w-10 h-10 text-slate-400 mx-auto mb-2.5" />
          )}
          <h3 className="text-sm font-semibold text-slate-900">{emptyTitle}</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">{emptyDesc}</p>
          <button
            type="button"
            onClick={() => {
              setMemberModalRole(role);
              setMemberToEdit(null);
              setMemberModalOpen(true);
            }}
            disabled={stls.length === 0}
            className="min-h-[40px] px-4 text-xs font-semibold rounded-md bg-[#0F294A] hover:bg-[#1E3A5F] text-white transition-colors disabled:opacity-50"
          >
            {stls.length === 0 ? 'Create an STL First' : addLabel}
          </button>
        </div>
      );
    }

    return (
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 pl-4 pr-2 w-10">#</th>
                <th className="py-3 px-3">Member</th>
                <th className="py-3 px-3">Assigned STL</th>
                <th className="py-3 px-3 text-center">Monthly (P / A / L)</th>
                <th className="py-3 px-3 text-right">Wallet Balance</th>
                <th className="py-3 pl-3 pr-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {list.map((member, idx) => {
                const stl = stls.find((s) => s.id === member.stlId);
                const stats = getMemberStats(member.id);

                return (
                  <tr key={member.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 pl-4 pr-2 font-mono text-slate-500 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3 min-w-[160px]">
                      <button
                        type="button"
                        onClick={() => setInspectedMember(member)}
                        className="font-semibold text-slate-900 hover:text-[#0F294A] hover:underline text-left block"
                      >
                        {member.name}
                      </button>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {member.phone}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                      {stl?.name || 'Unassigned'}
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
                          title="Attendance History"
                        >
                          <History className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMemberForBalance(member);
                            setBalanceModalOpen(true);
                          }}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                          title="Adjust Wallet Balance"
                        >
                          <Wallet className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMemberModalRole(role);
                            setMemberToEdit(member);
                            setMemberModalOpen(true);
                          }}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                          title="Edit Details"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMember(member)}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-slate-600 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                          title="Delete Member"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderAttendanceSummaryTable = (
    title: string,
    prefix: 'TL' | 'TT',
    list: Member[],
    emptyLabel: string
  ) => (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
          {title} <span className="font-mono text-slate-500 tabular-nums">({list.length})</span>
        </h3>
      </div>

      {list.length === 0 ? (
        <div className="text-center py-10 bg-white border border-slate-200 rounded-lg text-slate-500 text-xs">
          {emptyLabel}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 pl-4 pr-2 w-10">#</th>
                  <th className="py-2.5 px-3">Member</th>
                  <th className="py-2.5 px-3">STL Unit</th>
                  <th className="py-2.5 px-3 text-center">P / A / L</th>
                  <th className="py-2.5 px-3 text-right">Fine</th>
                  <th className="py-2.5 px-3 text-right">Balance</th>
                  <th className="py-2.5 pl-3 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {list.map((member, idx) => {
                  const stats = getMemberStats(member.id);
                  const stl = stls.find((s) => s.id === member.stlId);
                  const cleanName = member.name.replace(/^(TL|TT)[\s.:-]*/i, '').trim();

                  return (
                    <tr key={member.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 pl-4 pr-2 font-mono text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-900 whitespace-nowrap">
                        <span className="font-mono text-[11px] text-slate-500 mr-1.5">{prefix}</span>
                        {cleanName}
                      </td>
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                        {stl?.name || 'Unassigned'}
                      </td>
                      <td className="py-3 px-3 text-center font-mono tabular-nums whitespace-nowrap">
                        <span className="text-emerald-700 font-medium">{stats.present}</span>
                        <span className="text-slate-300 mx-1">/</span>
                        <span className="text-rose-700 font-medium">{stats.absent}</span>
                        <span className="text-slate-300 mx-1">/</span>
                        <span className="text-amber-700 font-medium">{stats.leave}</span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-medium text-rose-700 tabular-nums whitespace-nowrap">
                        BDT {stats.totalFine.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        BDT {member.balance.toLocaleString()}
                      </td>
                      <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInspectedMember(member)}
                            className="min-h-[36px] px-3 rounded-md bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-500" />
                            <span>View Details</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMember(member)}
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                            title="Delete Member"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 pb-20 space-y-5">
      {stlModalOpen && (
        <STLModal
          isOpen={stlModalOpen}
          stlToEdit={stlToEdit}
          onClose={() => {
            setStlModalOpen(false);
            setStlToEdit(null);
          }}
          onSaved={() => {}}
        />
      )}

      {memberModalOpen && (
        <MemberModal
          isOpen={memberModalOpen}
          memberToEdit={memberToEdit}
          targetRole={memberModalRole}
          stls={stls}
          defaultStlId={memberModalDefaultStlId}
          onClose={() => {
            setMemberModalOpen(false);
            setMemberToEdit(null);
            setMemberModalDefaultStlId(undefined);
          }}
          onSaved={() => {}}
        />
      )}

      {balanceModalOpen && (
        <BalanceModal
          isOpen={balanceModalOpen}
          member={memberForBalance}
          onClose={() => {
            setBalanceModalOpen(false);
            setMemberForBalance(null);
          }}
          onSaved={() => {}}
        />
      )}

      {inspectedMember && (
        <MemberDetailModal
          member={inspectedMember}
          stl={stls.find((s) => s.id === inspectedMember.stlId)}
          allAttendance={attendance}
          transactions={transactions}
          onClose={() => setInspectedMember(null)}
        />
      )}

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

      {manageAttendanceModalOpen && (
        <AdminSTLAttendanceModal
          isOpen={manageAttendanceModalOpen}
          stl={manageAttendanceSTL}
          stls={stls}
          members={members}
          attendance={attendance}
          settings={settings}
          onClose={() => {
            setManageAttendanceModalOpen(false);
            setManageAttendanceSTL(null);
          }}
        />
      )}

      {/* Unified 4-Column Executive KPI Strip */}
      <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="px-4 py-4 sm:px-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Authorized STLs
          </p>
          <p className="font-mono text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {stls.length}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Active Sub Team Leaders</p>
        </div>

        <div className="px-4 py-4 sm:px-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Team Roster
          </p>
          <p className="font-mono text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {members.length}
          </p>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {teamLeadersList.length} Leaders · {teamTrainersList.length} Trainers
          </p>
        </div>

        <div className="px-4 py-4 sm:px-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Total Member Capital
          </p>
          <p className="font-mono text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            BDT {financialMetrics.totalBalance.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Combined wallet balance</p>
        </div>

        <div className="px-4 py-4 sm:px-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Monthly Fines
          </p>
          <p className="font-mono text-2xl font-bold text-rose-700 mt-1 tabular-nums">
            BDT {financialMetrics.monthlyFines.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            Rate: BDT {settings.absentPenaltyAmount || 50} / absence
          </p>
        </div>
      </div>

      {/* Compact Mobile/Tablet Underline Switcher (Desktop uses Top Navbar) */}
      <div className="lg:hidden flex items-center gap-5 border-b border-slate-200 overflow-x-auto no-scrollbar px-1">
        {mobileTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setSearchQuery('');
              }}
              className={`py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'border-[#0F294A] text-[#0F294A] font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: STL ACCOUNTS */}
      {activeTab === 'stls' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg px-4 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                Sub Team Leader (STL) Directory
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Inspect each STL&apos;s assigned Team Leaders, Team Trainers, sub-STLs, and login credentials.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              {stls.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const allOpen = stls.every((s) => expandedStlIds[s.id]);
                    const next: Record<string, boolean> = {};
                    stls.forEach((s) => {
                      next[s.id] = !allOpen;
                    });
                    setExpandedStlIds(next);
                  }}
                  className="min-h-[40px] px-3.5 rounded-md bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-medium transition-colors whitespace-nowrap"
                >
                  {stls.every((s) => expandedStlIds[s.id]) ? 'Collapse All Rosters' : 'Expand All Rosters'}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setStlToEdit(null);
                  setStlModalOpen(true);
                }}
                className="min-h-[40px] px-4 rounded-md bg-[#0F294A] hover:bg-[#1E3A5F] text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Create STL Account</span>
              </button>
            </div>
          </div>

          {stls.length === 0 ? (
            <div className="text-center py-14 bg-white border border-slate-200 rounded-lg px-6">
              <ShieldCheck className="w-10 h-10 text-slate-400 mx-auto mb-2.5" />
              <h3 className="text-sm font-semibold text-slate-900">No STL Accounts Registered</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
                Create a Sub Team Leader account with phone credentials to begin tracking attendance.
              </p>
              <button
                type="button"
                onClick={() => {
                  setStlToEdit(null);
                  setStlModalOpen(true);
                }}
                className="min-h-[40px] px-4 text-xs font-semibold rounded-md bg-[#0F294A] text-white"
              >
                Create First STL
              </button>
            </div>
          ) : (
            <>
              {/* Desktop Formal Table with Expandable Roster */}
              <div className="hidden md:block bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3 pl-4 pr-2 w-10">#</th>
                        <th className="py-3 px-3">STL Account</th>
                        <th className="py-3 px-3">Phone (Login ID)</th>
                        <th className="py-3 px-3">Password</th>
                        <th className="py-3 px-3">Assigned Roster</th>
                        <th className="py-3 pl-3 pr-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {stls.map((stl, idx) => {
                        const stlLeaders = members.filter(
                          (m) => m.stlId === stl.id && m.role === 'TEAM_LEADER'
                        );
                        const stlTrainers = members.filter(
                          (m) => m.stlId === stl.id && m.role === 'TEAM_TRAINER'
                        );
                        const childStls = stls.filter((s) => s.parentStlId === stl.id);
                        const parentStl = stl.parentStlId
                          ? stls.find((s) => s.id === stl.parentStlId)
                          : null;
                        const isPassVisible = visiblePasswords[stl.id] || false;
                        const isExpanded = expandedStlIds[stl.id] || false;

                        return (
                          <React.Fragment key={stl.id}>
                            <tr className="hover:bg-slate-50/70 transition-colors">
                              <td className="py-3.5 pl-4 pr-2 font-mono text-slate-500 tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="py-3.5 px-3">
                                <div className="font-semibold text-slate-900">{stl.name}</div>
                                {parentStl && (
                                  <div className="text-[11px] text-slate-500 mt-0.5">
                                    Created under: {parentStl.name}
                                  </div>
                                )}
                              </td>
                              <td className="py-3.5 px-3 font-mono text-slate-700 tabular-nums">
                                {stl.phone}
                              </td>
                              <td className="py-3.5 px-3">
                                <div className="inline-flex items-center gap-2 font-mono text-slate-700">
                                  <span>{isPassVisible ? stl.password : '••••••••'}</span>
                                  <button
                                    type="button"
                                    onClick={() => togglePassword(stl.id)}
                                    className="text-slate-500 hover:text-slate-900 p-1"
                                    title={isPassVisible ? 'Hide password' : 'Show password'}
                                  >
                                    {isPassVisible ? (
                                      <EyeOff className="w-3.5 h-3.5" />
                                    ) : (
                                      <Eye className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </div>
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => toggleStlExpand(stl.id)}
                                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F294A] hover:underline tabular-nums"
                                >
                                  <span>
                                    {stlLeaders.length} Leaders · {stlTrainers.length} Trainers
                                    {childStls.length > 0 ? ` · ${childStls.length} Sub-STLs` : ''}
                                  </span>
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </td>
                              <td className="py-3.5 pl-3 pr-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setManageAttendanceSTL(stl);
                                      setManageAttendanceModalOpen(true);
                                    }}
                                    className="min-h-[36px] px-3 rounded-md bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                                  >
                                    <CalendarCheck className="w-3.5 h-3.5 text-[#0F294A]" />
                                    <span>Manage Day</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setStlToEdit(stl);
                                      setStlModalOpen(true);
                                    }}
                                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                                    title="Edit STL"
                                  >
                                    <Edit2 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSTL(stl)}
                                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-slate-600 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                                    title="Delete STL"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>

                            {isExpanded && (
                              <tr className="bg-slate-50/80">
                                <td colSpan={6} className="px-6 py-4">
                                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                    {/* Team Leaders under this STL */}
                                    <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                                      <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-700">
                                          Team Leaders ({stlLeaders.length})
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setMemberModalRole('TEAM_LEADER');
                                            setMemberToEdit(null);
                                            setMemberModalDefaultStlId(stl.id);
                                            setMemberModalOpen(true);
                                          }}
                                          className="text-[11px] font-semibold text-[#0F294A] hover:underline inline-flex items-center gap-1"
                                        >
                                          <Plus className="w-3 h-3" />
                                          <span>Add Leader</span>
                                        </button>
                                      </div>

                                      {stlLeaders.length === 0 ? (
                                        <p className="text-xs text-slate-500 px-3.5 py-4">
                                          No Team Leaders assigned under this STL.
                                        </p>
                                      ) : (
                                        <div className="divide-y divide-slate-200">
                                          {stlLeaders.map((m, mIdx) => {
                                            const stats = getMemberStats(m.id);
                                            return (
                                              <div
                                                key={m.id}
                                                className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                                              >
                                                <div className="min-w-0">
                                                  <button
                                                    type="button"
                                                    onClick={() => setInspectedMember(m)}
                                                    className="font-semibold text-slate-900 hover:text-[#0F294A] hover:underline text-left truncate block"
                                                  >
                                                    <span className="font-mono text-slate-400 mr-1.5">
                                                      {mIdx + 1}.
                                                    </span>
                                                    {m.name}
                                                  </button>
                                                  <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                                                    {m.phone || 'No phone'} · {stats.present}P /{' '}
                                                    {stats.absent}A / {stats.leave}L · BDT{' '}
                                                    {m.balance.toLocaleString()}
                                                  </div>
                                                </div>
                                                <div className="flex items-center gap-1 shrink-0">
                                                  <button
                                                    type="button"
                                                    onClick={() => setInspectedMember(m)}
                                                    className="p-1.5 text-slate-500 hover:text-[#0F294A] rounded"
                                                    title="Inspect Logs"
                                                  >
                                                    <Eye className="w-3.5 h-3.5" />
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={() => handleDeleteMember(m)}
                                                    className="p-1.5 text-slate-500 hover:text-rose-700 rounded"
                                                    title="Delete Member"
                                                  >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                  </button>
                                                </div>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </div>

                                    {/* Team Trainers under this STL */}
                                    <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                                      <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-700">
                                          Team Trainers ({stlTrainers.length})
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setMemberModalRole('TEAM_TRAINER');
                                            setMemberToEdit(null);
                                            setMemberModalDefaultStlId(stl.id);
                                            setMemberModalOpen(true);
                                          }}
                                          className="text-[11px] font-semibold text-[#0F294A] hover:underline inline-flex items-center gap-1"
                                        >
                                          <Plus className="w-3 h-3" />
                                          <span>Add Trainer</span>
                                        </button>
                                      </div>

                                      {stlTrainers.length === 0 ? (
                                        <p className="text-xs text-slate-500 px-3.5 py-4">
                                          No Team Trainers assigned under this STL.
                                        </p>
                                      ) : (
                                        <div className="divide-y divide-slate-200">
                                          {stlTrainers.map((m, mIdx) => {
                                            const stats = getMemberStats(m.id);
                                            return (
                                              <div
                                                key={m.id}
                                                className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                                              >
                                                <div className="min-w-0">
                                                  <button
                                                    type="button"
                                                    onClick={() => setInspectedMember(m)}
                                                    className="font-semibold text-slate-900 hover:text-[#0F294A] hover:underline text-left truncate block"
                                                  >
                                                    <span className="font-mono text-slate-400 mr-1.5">
                                                      {mIdx + 1}.
                                                    </span>
                                                    {m.name}
                                                  </button>
                                                  <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                                                    {m.phone || 'No phone'} · {stats.present}P /{' '}
                                                    {stats.absent}A / {stats.leave}L · BDT{' '}
                                                    {m.balance.toLocaleString()}
                                                  </div>
                                                </div>
                                                <div className="flex items-center gap-1 shrink-0">
                                                  <button
                                                    type="button"
                                                    onClick={() => setInspectedMember(m)}
                                                    className="p-1.5 text-slate-500 hover:text-[#0F294A] rounded"
                                                    title="Inspect Logs"
                                                  >
                                                    <Eye className="w-3.5 h-3.5" />
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={() => handleDeleteMember(m)}
                                                    className="p-1.5 text-slate-500 hover:text-rose-700 rounded"
                                                    title="Delete Member"
                                                  >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                  </button>
                                                </div>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  {childStls.length > 0 && (
                                    <div className="mt-3 bg-white border border-slate-200 rounded-md px-3.5 py-2.5 text-xs">
                                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mr-2">
                                        Sub-STLs Created By {stl.name}:
                                      </span>
                                      <span className="text-slate-800 font-medium">
                                        {childStls.map((c) => `${c.name} (${c.phone})`).join(' · ')}
                                      </span>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile Stacked Hairline List with Expandable Roster */}
              <div className="md:hidden bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
                {stls.map((stl) => {
                  const stlLeaders = members.filter(
                    (m) => m.stlId === stl.id && m.role === 'TEAM_LEADER'
                  );
                  const stlTrainers = members.filter(
                    (m) => m.stlId === stl.id && m.role === 'TEAM_TRAINER'
                  );
                  const parentStl = stl.parentStlId
                    ? stls.find((s) => s.id === stl.parentStlId)
                    : null;
                  const isPassVisible = visiblePasswords[stl.id] || false;
                  const isExpanded = expandedStlIds[stl.id] || false;

                  return (
                    <div key={stl.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">{stl.name}</h3>
                          {parentStl && (
                            <p className="text-[11px] text-slate-500">
                              Created under: {parentStl.name}
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleStlExpand(stl.id)}
                            className="text-xs font-medium text-[#0F294A] mt-0.5 tabular-nums inline-flex items-center gap-1"
                          >
                            <span>
                              {stlLeaders.length} Leaders · {stlTrainers.length} Trainers
                            </span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setStlToEdit(stl);
                              setStlModalOpen(true);
                            }}
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-600 hover:text-slate-900 rounded-md"
                            title="Edit STL"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSTL(stl)}
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-600 hover:text-rose-700 rounded-md"
                            title="Delete STL"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                        <div>
                          <span className="text-[11px] text-slate-500 block">Phone ID</span>
                          <span className="font-mono font-medium text-slate-900 tabular-nums">
                            {stl.phone}
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-500 block">Password</span>
                          <span className="font-mono font-medium text-slate-900 inline-flex items-center gap-1.5">
                            <span>{isPassVisible ? stl.password : '••••••••'}</span>
                            <button
                              type="button"
                              onClick={() => togglePassword(stl.id)}
                              className="text-slate-500"
                            >
                              {isPassVisible ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </span>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-3 text-xs">
                          <div>
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                              Team Leaders ({stlLeaders.length})
                            </div>
                            {stlLeaders.length === 0 ? (
                              <p className="text-slate-500 text-[11px]">None assigned</p>
                            ) : (
                              <ul className="space-y-1">
                                {stlLeaders.map((m) => (
                                  <li key={m.id} className="flex items-center justify-between">
                                    <span className="font-medium text-slate-900">{m.name}</span>
                                    <span className="font-mono text-slate-600 tabular-nums">
                                      BDT {m.balance}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                          <div>
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                              Team Trainers ({stlTrainers.length})
                            </div>
                            {stlTrainers.length === 0 ? (
                              <p className="text-slate-500 text-[11px]">None assigned</p>
                            ) : (
                              <ul className="space-y-1">
                                {stlTrainers.map((m) => (
                                  <li key={m.id} className="flex items-center justify-between">
                                    <span className="font-medium text-slate-900">{m.name}</span>
                                    <span className="font-mono text-slate-600 tabular-nums">
                                      BDT {m.balance}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setManageAttendanceSTL(stl);
                          setManageAttendanceModalOpen(true);
                        }}
                        className="w-full min-h-[40px] rounded-md bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-medium inline-flex items-center justify-center gap-1.5"
                      >
                        <CalendarCheck className="w-3.5 h-3.5 text-[#0F294A]" />
                        <span>Manage Daily Attendance</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: TEAM LEADERS */}
      {activeTab === 'team_leaders' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg px-4 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                Team Leaders Directory
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Register and track Team Leaders assigned under Sub Team Leaders.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setMemberModalRole('TEAM_LEADER');
                setMemberToEdit(null);
                setMemberModalOpen(true);
              }}
              className="min-h-[40px] px-4 rounded-md bg-[#0F294A] hover:bg-[#1E3A5F] text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Team Leader</span>
            </button>
          </div>

          {teamLeadersList.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-col sm:flex-row items-center justify-between gap-2.5">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search leader name or phone..."
                  className="w-full pl-9 pr-3 min-h-[40px] bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20 focus:border-[#0F294A]"
                />
              </div>

              {stls.length > 1 && (
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <Filter className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <select
                    value={stlFilter}
                    onChange={(e) => setStlFilter(e.target.value)}
                    className="bg-white border border-slate-200 text-slate-800 text-xs font-medium rounded-md px-3 min-h-[40px] focus:outline-none focus:border-[#0F294A] w-full sm:w-auto"
                  >
                    <option value="ALL">All STLs</option>
                    {stls.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {renderRosterTable(
            filteredTeamLeaders,
            'TEAM_LEADER',
            'No Team Leaders Registered',
            'Add Team Leaders to assign them under an STL unit and track attendance.',
            'Add First Team Leader'
          )}
        </div>
      )}

      {/* TAB 3: TEAM TRAINERS */}
      {activeTab === 'team_trainers' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg px-4 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                Team Trainers Directory
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Register and track Team Trainers assigned under Sub Team Leaders.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setMemberModalRole('TEAM_TRAINER');
                setMemberToEdit(null);
                setMemberModalOpen(true);
              }}
              className="min-h-[40px] px-4 rounded-md bg-[#0F294A] hover:bg-[#1E3A5F] text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Team Trainer</span>
            </button>
          </div>

          {teamTrainersList.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-col sm:flex-row items-center justify-between gap-2.5">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search trainer name or phone..."
                  className="w-full pl-9 pr-3 min-h-[40px] bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20 focus:border-[#0F294A]"
                />
              </div>

              {stls.length > 1 && (
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <Filter className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <select
                    value={stlFilter}
                    onChange={(e) => setStlFilter(e.target.value)}
                    className="bg-white border border-slate-200 text-slate-800 text-xs font-medium rounded-md px-3 min-h-[40px] focus:outline-none focus:border-[#0F294A] w-full sm:w-auto"
                  >
                    <option value="ALL">All STLs</option>
                    {stls.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {renderRosterTable(
            filteredTeamTrainers,
            'TEAM_TRAINER',
            'No Team Trainers Registered',
            'Add Team Trainers to assign them under an STL unit and track attendance.',
            'Add First Team Trainer'
          )}
        </div>
      )}

      {/* TAB 4: ATTENDANCE SUMMARY */}
      {activeTab === 'attendance' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg px-4 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                Attendance Summary &amp; Audit Logs
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Current month attendance totals, deducted fines, and STL day-level controls.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportAdminPDF}
                className="min-h-[40px] px-4 rounded-md bg-[#0F294A] hover:bg-[#1E3A5F] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <FileText className="w-4 h-4" />
                <span>Export PDF Report</span>
              </button>

              {stls.length > 1 && (
                <select
                  value={stlFilter}
                  onChange={(e) => setStlFilter(e.target.value)}
                  className="bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-md px-3 min-h-[40px] focus:outline-none focus:border-[#0F294A]"
                >
                  <option value="ALL">All STLs</option>
                  {stls.map((s) => (
                    <option key={s.id} value={s.id}>
                      STL: {s.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg px-4 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                STL Daily Attendance Controller
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Select any Sub Team Leader to edit submitted daily attendance or clear a full day and refund fines.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setManageAttendanceSTL(stls[0] || null);
                setManageAttendanceModalOpen(true);
              }}
              className="min-h-[40px] px-4 rounded-md bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap transition-colors"
            >
              <CalendarCheck className="w-4 h-4 text-[#0F294A]" />
              <span>Manage STL Day Attendance</span>
            </button>
          </div>

          {renderAttendanceSummaryTable(
            'Team Leaders Attendance',
            'TL',
            filteredTeamLeaders,
            'No Team Leaders found.'
          )}

          {renderAttendanceSummaryTable(
            'Team Trainers Attendance',
            'TT',
            filteredTeamTrainers,
            'No Team Trainers found.'
          )}
        </div>
      )}

      {/* TAB 5: FINANCES & PENALTY */}
      {activeTab === 'finances' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6">
            <h3 className="font-display text-base font-bold text-slate-900">
              Absent Penalty Configuration
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Amount in BDT automatically deducted from a member&apos;s wallet when marked Absent.
            </p>

            {settingsSuccess && (
              <div className="mt-3 px-3.5 py-2.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Penalty rate updated and synchronized across all active sessions.</span>
              </div>
            )}

            {settingsError && (
              <div className="mt-3 px-3.5 py-2.5 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                <span>{settingsError}</span>
              </div>
            )}

            <form
              onSubmit={handleSavePenalty}
              className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
            >
              <div className="relative w-full sm:w-64">
                <span className="absolute left-3 top-2.5 text-slate-500 font-mono text-xs font-semibold">
                  BDT
                </span>
                <input
                  type="number"
                  min="0"
                  step="5"
                  value={penaltyInput}
                  onChange={(e) => setPenaltyInput(Number(e.target.value))}
                  required
                  className="w-full pl-12 pr-3.5 min-h-[40px] bg-slate-50 border border-slate-300 rounded-md font-mono text-sm font-semibold text-slate-900 tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20 focus:border-[#0F294A]"
                />
              </div>

              <button
                type="submit"
                disabled={isSavingSettings}
                className="min-h-[40px] px-5 rounded-md bg-[#0F294A] hover:bg-[#1E3A5F] font-semibold text-xs text-white transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                {isSavingSettings ? 'Saving...' : 'Save Penalty Rate'}
              </button>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="font-display text-base font-bold text-slate-900">
                Member Wallet Balances{' '}
                <span className="font-mono text-sm font-medium text-slate-500 tabular-nums">
                  ({members.length})
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Credit or debit member balances with auditable ledger transaction records.
              </p>
            </div>

            {members.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-8">
                No members registered. Add Team Leaders or Trainers first.
              </p>
            ) : (
              <div className="max-h-96 overflow-y-auto overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 sticky top-0">
                      <th className="py-2.5 pl-5 pr-3">Member</th>
                      <th className="py-2.5 px-3">Designation</th>
                      <th className="py-2.5 px-3 text-right">Balance</th>
                      <th className="py-2.5 pl-3 pr-5 text-right">Adjustment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {members.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 pl-5 pr-3 font-semibold text-slate-900">{m.name}</td>
                        <td className="py-3 px-3 text-slate-600">
                          {m.role === 'TEAM_LEADER' ? 'Team Leader' : 'Team Trainer'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                          BDT {m.balance.toLocaleString()}
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setMemberForBalance(m);
                              setBalanceModalOpen(true);
                            }}
                            className="min-h-[34px] px-3 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-md text-xs font-medium transition-colors"
                          >
                            Adjust Balance
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Danger Zone: Formal White Surface with Rose Hairline Border */}
          <div className="bg-white border border-rose-300 rounded-lg p-5 sm:p-6 space-y-3">
            <div>
              <h3 className="font-display text-base font-bold text-rose-800">
                Master System Reset
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Permanently clear all historical attendance records, purge transaction history, and reset all member wallet balances to 0 BDT.
              </p>
            </div>

            {resetSuccessMsg && (
              <div className="px-3.5 py-2.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{resetSuccessMsg}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleMasterClearAllData}
              disabled={isResettingData}
              className="min-h-[40px] px-4 rounded-md bg-rose-700 hover:bg-rose-800 text-white font-semibold text-xs transition-colors inline-flex items-center gap-2 disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              <span>
                {isResettingData ? 'Resetting All System Data...' : 'Reset All System Data'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 6: MONTHLY ATTENDANCE SHEET */}
      {activeTab === 'sheet' && (
        <MonthlySheetView
          members={members}
          attendance={attendance}
          onInspectMember={(m) => setInspectedMember(m)}
          isAdmin={true}
        />
      )}
    </div>
  );
};
