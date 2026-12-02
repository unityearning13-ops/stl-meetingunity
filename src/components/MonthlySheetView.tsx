import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
} from 'lucide-react';
import { Member, Attendance, STL } from '../types';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface MonthlySheetViewProps {
  members: Member[];
  attendance: Attendance[];
  activeSTL?: STL | null;
  onInspectMember: (member: Member) => void;
  isAdmin?: boolean;
}

export const MonthlySheetView: React.FC<MonthlySheetViewProps> = ({
  members,
  attendance,
  activeSTL,
  onInspectMember,
  isAdmin = false,
}) => {
  const today = new Date();
  const currentMonthStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthStr);
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'TEAM_LEADER' | 'TEAM_TRAINER'>('ALL');

  const [yearStr, monthStr] = selectedMonth.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);

  const totalDaysInMonth = new Date(year, month, 0).getDate();

  const displayMembers = useMemo(() => {
    let list = members;
    if (roleFilter !== 'ALL') {
      list = list.filter((m) => m.role === roleFilter);
    }
    return [...list].sort((a, b) => {
      if (a.role === b.role) return a.name.localeCompare(b.name);
      return a.role === 'TEAM_LEADER' ? -1 : 1;
    });
  }, [members, roleFilter]);

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month - 1 + delta, 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    setSelectedMonth(`${y}-${m}`);
  };

  const attendanceMap = useMemo(() => {
    const map = new Map<string, Attendance>();
    attendance.forEach((a) => {
      if (a.date.startsWith(selectedMonth)) {
        map.set(`${a.date}_${a.memberId}`, a);
      }
    });
    return map;
  }, [attendance, selectedMonth]);

  const memberMonthlyStats = useMemo(() => {
    const stats = new Map<
      string,
      { present: number; absent: number; leave: number; totalFine: number }
    >();

    members.forEach((m) => {
      let present = 0;
      let absent = 0;
      let leave = 0;
      let totalFine = 0;

      for (let day = 1; day <= totalDaysInMonth; day++) {
        const dayStr = String(day).padStart(2, '0');
        const dateKey = `${selectedMonth}-${dayStr}_${m.id}`;
        const record = attendanceMap.get(dateKey);
        if (record) {
          if (record.status === 'PRESENT') present++;
          else if (record.status === 'ABSENT') {
            absent++;
            totalFine += record.penaltyDeducted || 0;
          } else if (record.status === 'LEAVE') leave++;
        }
      }

      stats.set(m.id, { present, absent, leave, totalFine });
    });

    return stats;
  }, [members, attendanceMap, selectedMonth, totalDaysInMonth]);

  const overallStats = useMemo(() => {
    let totalP = 0;
    let totalA = 0;
    let totalL = 0;
    let totalFines = 0;

    memberMonthlyStats.forEach((st) => {
      totalP += st.present;
      totalA += st.absent;
      totalL += st.leave;
      totalFines += st.totalFine;
    });

    const totalMarked = totalP + totalA + totalL;
    const rate = totalMarked > 0 ? Math.round((totalP / totalMarked) * 100) : 0;

    return { totalP, totalA, totalL, totalFines, rate };
  }, [memberMonthlyStats]);

  const handleExportCSV = () => {
    let csv = `Member Name,Role,Phone,Present Days,Absent Days,Leave Days,Total Fines (BDT),Current Balance (BDT)\n`;
    displayMembers.forEach((m) => {
      const st = memberMonthlyStats.get(m.id) || { present: 0, absent: 0, leave: 0, totalFine: 0 };
      csv += `"${m.name}","${m.role === 'TEAM_LEADER' ? 'Team Leader' : 'Team Trainer'}","${m.phone}",${st.present},${st.absent},${st.leave},${st.totalFine},${m.balance}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Attendance_Sheet_${selectedMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    const tableData: Array<Array<string | number>> = [];
    const headers = [['SN', 'Designation', 'Member Name', 'P', 'A', 'L', 'Fine (BDT)']];

    displayMembers.forEach((m, i) => {
      const st = memberMonthlyStats.get(m.id) || { present: 0, absent: 0, leave: 0, totalFine: 0 };
      tableData.push([
        i + 1,
        m.role === 'TEAM_LEADER' ? 'Team Leader' : 'Team Trainer',
        m.name,
        st.present,
        st.absent,
        st.leave,
        st.totalFine || 0,
      ]);
    });

    doc.setFontSize(13);
    doc.text('Unity Earning E-Learning Platform', 14, 14);
    doc.setFontSize(10);
    doc.text(
      `Monthly Attendance Report | Month: ${selectedMonth} | Exported: ${new Date().toLocaleDateString()}`,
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

    doc.save(`Attendance_Report_${selectedMonth}.pdf`);
  };

  const teamLeaders = useMemo(
    () => displayMembers.filter((m) => m.role === 'TEAM_LEADER'),
    [displayMembers]
  );
  const teamTrainers = useMemo(
    () => displayMembers.filter((m) => m.role === 'TEAM_TRAINER'),
    [displayMembers]
  );

  const renderSectionTable = (title: string, list: Member[], emptyLabel: string) => (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-800">
          {title}
        </h3>
        <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
          {list.length} members
        </span>
      </div>

      {list.length === 0 ? (
        <p className="text-xs text-slate-500 text-center py-10">{emptyLabel}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500 bg-white">
                <th className="py-2.5 pl-4 pr-2 w-10">#</th>
                <th className="py-2.5 px-2">Member</th>
                <th className="py-2.5 px-2 text-center w-10">P</th>
                <th className="py-2.5 px-2 text-center w-10">A</th>
                <th className="py-2.5 px-2 text-center w-10">L</th>
                <th className="py-2.5 px-2 text-right">Fine</th>
                <th className="py-2.5 pl-2 pr-4 text-right w-16">Logs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {list.map((member, idx) => {
                const st = memberMonthlyStats.get(member.id) || {
                  present: 0,
                  absent: 0,
                  leave: 0,
                  totalFine: 0,
                };

                return (
                  <tr key={member.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 pl-4 pr-2 font-mono text-slate-500 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-2 min-w-[140px]">
                      <div className="font-medium text-slate-900 truncate">{member.name}</div>
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {member.phone}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono font-medium text-emerald-700 tabular-nums">
                      {st.present}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono font-medium text-rose-700 tabular-nums">
                      {st.absent}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono font-medium text-amber-700 tabular-nums">
                      {st.leave}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-medium text-rose-700 tabular-nums whitespace-nowrap">
                      {st.totalFine > 0 ? `BDT ${st.totalFine}` : '0'}
                    </td>
                    <td className="py-2.5 pl-2 pr-4 text-right">
                      <button
                        type="button"
                        onClick={() => onInspectMember(member)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#0F294A] hover:underline"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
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
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 tracking-tight">
            Monthly Attendance Report
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {activeSTL ? `STL Unit: ${activeSTL.name}` : 'Consolidated Organization Register'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center bg-slate-50 border border-slate-200 rounded-md">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="min-h-[38px] px-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-l-md"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-transparent font-mono text-xs font-medium text-slate-900 tabular-nums focus:outline-none cursor-pointer px-2"
            />
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="min-h-[38px] px-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-r-md"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-md border border-slate-200 text-xs font-medium">
            <button
              type="button"
              onClick={() => setRoleFilter('ALL')}
              className={`px-3 min-h-[34px] rounded transition-colors ${
                roleFilter === 'ALL' ? 'bg-[#0F294A] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setRoleFilter('TEAM_LEADER')}
              className={`px-3 min-h-[34px] rounded transition-colors ${
                roleFilter === 'TEAM_LEADER'
                  ? 'bg-[#0F294A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Leaders
            </button>
            <button
              type="button"
              onClick={() => setRoleFilter('TEAM_TRAINER')}
              className={`px-3 min-h-[34px] rounded transition-colors ${
                roleFilter === 'TEAM_TRAINER'
                  ? 'bg-[#0F294A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Trainers
            </button>
          </div>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={handleExportCSV}
                className="min-h-[38px] px-3 rounded-md bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap"
                title="Export CSV"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>

              <button
                type="button"
                onClick={handleExportPDF}
                className="min-h-[38px] px-3 rounded-md bg-[#0F294A] text-white hover:bg-[#1E3A5F] transition-colors inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap"
                title="Export PDF Report"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>PDF Report</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Unified Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="px-4 py-3">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Total Present
          </p>
          <p className="font-mono text-lg font-bold text-emerald-700 tabular-nums mt-0.5">
            {overallStats.totalP}
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Total Absent
          </p>
          <p className="font-mono text-lg font-bold text-rose-700 tabular-nums mt-0.5">
            {overallStats.totalA}
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Total Leave
          </p>
          <p className="font-mono text-lg font-bold text-amber-700 tabular-nums mt-0.5">
            {overallStats.totalL}
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Monthly Fines
          </p>
          <p className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
            BDT {overallStats.totalFines.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {(roleFilter === 'ALL' || roleFilter === 'TEAM_LEADER') &&
          renderSectionTable('Team Leaders', teamLeaders, 'No Team Leaders found')}

        {(roleFilter === 'ALL' || roleFilter === 'TEAM_TRAINER') &&
          renderSectionTable('Team Trainers', teamTrainers, 'No Team Trainers found')}
      </div>
    </div>
  );
};
