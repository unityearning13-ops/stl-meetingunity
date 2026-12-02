import React, { useState } from 'react';
import {
  X,
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  FileText,
} from 'lucide-react';
import { Member, Attendance, STL, Transaction } from '../types';

interface MemberDetailModalProps {
  member: Member | null;
  stl?: STL;
  allAttendance: Attendance[];
  transactions: Transaction[];
  onClose: () => void;
}

export const MemberDetailModal: React.FC<MemberDetailModalProps> = ({
  member,
  stl,
  allAttendance,
  transactions,
  onClose,
}) => {
  const today = new Date();
  const currentMonthStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);

  if (!member) return null;

  const cleanName = member.name.replace(/^(TL|TT)[\s.:-]*/i, '').trim();
  const prefix = member.role === 'TEAM_LEADER' ? 'TL' : 'TT';
  const roleTitle = member.role === 'TEAM_LEADER' ? 'Team Leader' : 'Team Trainer';

  const memberAttendance = allAttendance
    .filter((a) => a.memberId === member.id && a.date.startsWith(selectedMonth))
    .sort((a, b) => b.date.localeCompare(a.date));

  const presentRecords = memberAttendance.filter((a) => a.status === 'PRESENT');
  const absentRecords = memberAttendance.filter((a) => a.status === 'ABSENT');
  const leaveRecords = memberAttendance.filter((a) => a.status === 'LEAVE');
  const totalFines = absentRecords.reduce((sum, a) => sum + (a.penaltyDeducted || 0), 0);

  const memberTransactions = transactions.filter((tx) => tx.memberId === member.id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col text-slate-900 overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {roleTitle} · {stl ? `STL: ${stl.name}` : 'Unassigned'}
            </p>
            <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">
              <span className="font-mono text-sm text-slate-500 mr-1.5">{prefix}</span>
              {cleanName}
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

        {/* Month Selector & 4-Column Metric Strip */}
        <div className="p-4 sm:p-5 bg-white border-b border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <label htmlFor="monthSelect" className="text-xs font-semibold text-slate-700">
                Statement Month:
              </label>
              <input
                id="monthSelect"
                type="month"
                min="2024-01"
                max="2030-12"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="bg-white border border-slate-300 rounded-md px-2.5 min-h-[36px] font-mono text-xs font-semibold text-slate-900 tabular-nums focus:outline-none focus:border-[#0F294A] cursor-pointer"
              />
            </div>

            <div className="text-xs text-slate-600">
              Wallet Balance:{' '}
              <span
                className={`font-mono font-bold tabular-nums ${
                  member.balance >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                BDT {member.balance.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 border border-slate-200 rounded-md divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-slate-50">
            <div className="px-3 py-2.5">
              <span className="text-[11px] font-medium text-slate-500 block">Present</span>
              <span className="font-mono text-base font-bold text-emerald-700 tabular-nums">
                {presentRecords.length}
              </span>
            </div>
            <div className="px-3 py-2.5">
              <span className="text-[11px] font-medium text-slate-500 block">Absent</span>
              <span className="font-mono text-base font-bold text-rose-700 tabular-nums">
                {absentRecords.length}
              </span>
            </div>
            <div className="px-3 py-2.5">
              <span className="text-[11px] font-medium text-slate-500 block">Leave</span>
              <span className="font-mono text-base font-bold text-amber-700 tabular-nums">
                {leaveRecords.length}
              </span>
            </div>
            <div className="px-3 py-2.5">
              <span className="text-[11px] font-medium text-slate-500 block">Total Fine</span>
              <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                BDT {totalFines.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        {/* Records Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          <div className="space-y-2">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Daily Attendance Records ({memberAttendance.length})
            </h4>

            {memberAttendance.length === 0 ? (
              <div className="text-center py-10 px-4 bg-slate-50 rounded-md border border-slate-200">
                <Calendar className="w-7 h-7 text-slate-400 mx-auto mb-1.5" />
                <p className="text-xs font-semibold text-slate-900">
                  No records for {selectedMonth}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Attendance logs will appear here once submitted.
                </p>
              </div>
            ) : (
              <div className="border border-slate-200 rounded-md divide-y divide-slate-200 overflow-hidden">
                {memberAttendance.map((rec) => {
                  const dateObj = new Date(rec.date + 'T00:00:00');
                  const fullDate = dateObj.toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  });

                  const timeString = rec.markedAt
                    ? new Date(rec.markedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })
                    : 'Not recorded';

                  return (
                    <div
                      key={rec.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">{fullDate}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                          Time: {timeString}
                          {rec.notes && <span className="ml-2 text-amber-700 font-sans">({rec.notes})</span>}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        {rec.status === 'PRESENT' && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Present</span>
                          </span>
                        )}
                        {rec.status === 'ABSENT' && (
                          <div>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Absent</span>
                            </span>
                            {rec.penaltyDeducted > 0 && (
                              <span className="block text-[11px] font-mono font-semibold text-rose-700 tabular-nums">
                                -BDT {rec.penaltyDeducted}
                              </span>
                            )}
                          </div>
                        )}
                        {rec.status === 'LEAVE' && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Leave</span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {memberTransactions.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-200">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                <span>Wallet Transaction Logs</span>
              </h4>
              <div className="border border-slate-200 rounded-md divide-y divide-slate-200 overflow-hidden">
                {memberTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="px-3.5 py-2.5 bg-white text-xs flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-slate-900 block truncate">{tx.reason}</span>
                      <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {new Date(tx.createdAt).toLocaleDateString()} · Balance: BDT{' '}
                        {tx.previousBalance} → BDT {tx.newBalance}
                      </span>
                    </div>
                    <span
                      className={`font-mono font-semibold tabular-nums shrink-0 ${
                        tx.type === 'PENALTY' || tx.type === 'ADMIN_DEBIT'
                          ? 'text-rose-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {tx.type === 'PENALTY' || tx.type === 'ADMIN_DEBIT' ? '-' : '+'}BDT {tx.amount}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-4 text-xs font-semibold rounded-md bg-[#0F294A] hover:bg-[#1E3A5F] text-white transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
