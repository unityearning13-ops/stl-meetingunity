import React, { useState } from 'react';
import { X, PlusCircle, MinusCircle, AlertCircle, FileText } from 'lucide-react';
import { Member } from '../types';
import { adjustMemberBalance } from '../services/firestoreService';

interface BalanceModalProps {
  isOpen: boolean;
  member: Member | null;
  onClose: () => void;
  onSaved: () => void;
}

export const BalanceModal: React.FC<BalanceModalProps> = ({
  isOpen,
  member,
  onClose,
  onSaved,
}) => {
  const [type, setType] = useState<'ADMIN_CREDIT' | 'ADMIN_DEBIT'>('ADMIN_CREDIT');
  const [amount, setAmount] = useState<number>(100);
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen || !member) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || amount <= 0) {
      setErrorMsg('Please specify a positive amount.');
      return;
    }
    if (!reason.trim()) {
      setErrorMsg('Please enter a note or reason for this balance adjustment.');
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMsg('');
      await adjustMemberBalance(member.id, amount, type, reason.trim());
      onSaved();
      onClose();
    } catch (err) {
      console.error('Error adjusting balance:', err);
      setErrorMsg('Failed to update balance. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const calculatedNewBalance =
    type === 'ADMIN_CREDIT'
      ? member.balance + (Number(amount) || 0)
      : member.balance - (Number(amount) || 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl max-w-md w-full overflow-hidden text-slate-900">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Wallet Ledger Adjustment
            </p>
            <h3 className="font-display text-base font-bold text-slate-900 tracking-tight">
              {member.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-200/60 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-5 space-y-4">
            {errorMsg && (
              <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-2 divide-x divide-slate-200 bg-slate-50 border border-slate-200 rounded-md">
              <div className="p-3">
                <span className="text-[11px] font-medium text-slate-500 block">
                  Current Balance
                </span>
                <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                  BDT {member.balance.toLocaleString()}
                </span>
              </div>
              <div className="p-3 text-right">
                <span className="text-[11px] font-medium text-slate-500 block">
                  Projected Balance
                </span>
                <span
                  className={`font-mono text-base font-bold tabular-nums ${
                    calculatedNewBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  BDT {calculatedNewBalance.toLocaleString()}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Adjustment Type
              </label>
              <div className="grid grid-cols-2 rounded-md border border-slate-200 overflow-hidden divide-x divide-slate-200 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setType('ADMIN_CREDIT')}
                  className={`min-h-[40px] px-3 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    type === 'ADMIN_CREDIT'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Credit (+)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setType('ADMIN_DEBIT')}
                  className={`min-h-[40px] px-3 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    type === 'ADMIN_DEBIT'
                      ? 'bg-rose-700 text-white'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  <MinusCircle className="w-3.5 h-3.5" />
                  <span>Debit (-)</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Amount (BDT) <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-mono font-semibold text-xs">
                  BDT
                </span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  placeholder="e.g. 200"
                  required
                  className="w-full pl-12 pr-3 min-h-[40px] bg-white border border-slate-300 rounded-md font-mono text-sm font-semibold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20 focus:border-[#0F294A]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Adjustment Reason / Note <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <FileText className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Meeting incentive, Fine refund, Balance correction"
                  required
                  className="w-full pl-9 pr-3 min-h-[40px] bg-white border border-slate-300 rounded-md text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20 focus:border-[#0F294A]"
                />
              </div>
            </div>
          </div>

          <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 text-xs font-medium rounded-md bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`min-h-[40px] px-5 text-xs font-semibold rounded-md text-white transition-colors disabled:opacity-50 ${
                type === 'ADMIN_CREDIT'
                  ? 'bg-emerald-700 hover:bg-emerald-800'
                  : 'bg-rose-700 hover:bg-rose-800'
              }`}
            >
              {isSubmitting
                ? 'Updating...'
                : type === 'ADMIN_CREDIT'
                ? 'Confirm Credit'
                : 'Confirm Debit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
