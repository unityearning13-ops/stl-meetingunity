import React, { useState, useEffect } from 'react';
import { X, User, Shield, Phone } from 'lucide-react';
import { Member, STL, MemberRole } from '../types';
import { createMember, updateMember } from '../services/firestoreService';

interface MemberModalProps {
  isOpen: boolean;
  memberToEdit?: Member | null;
  targetRole: MemberRole;
  stls: STL[];
  defaultStlId?: string;
  onClose: () => void;
  onSaved: () => void;
}

export const MemberModal: React.FC<MemberModalProps> = ({
  isOpen,
  memberToEdit,
  targetRole,
  stls,
  defaultStlId,
  onClose,
  onSaved,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [stlId, setStlId] = useState(defaultStlId || stls[0]?.id || '');
  const [balance, setBalance] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const roleLabel = targetRole === 'TEAM_LEADER' ? 'Team Leader' : 'Team Trainer';

  useEffect(() => {
    if (memberToEdit) {
      setName(memberToEdit.name);
      setPhone(memberToEdit.phone);
      setStlId(memberToEdit.stlId);
      setBalance(memberToEdit.balance);
    } else {
      setName('');
      setPhone('');
      setStlId(defaultStlId || stls[0]?.id || '');
      setBalance(0);
    }
    setErrorMsg('');
  }, [memberToEdit, targetRole, stls, defaultStlId, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !stlId) {
      setErrorMsg(`Please enter ${roleLabel} name and select an STL mapping.`);
      return;
    }

    const finalPhone = phone.trim();

    try {
      setIsSubmitting(true);
      setErrorMsg('');

      if (memberToEdit) {
        await updateMember(memberToEdit.id, {
          name: name.trim(),
          phone: finalPhone,
          role: targetRole,
          stlId,
          balance: Number(balance) || 0,
        });
      } else {
        await createMember({
          name: name.trim(),
          phone: finalPhone,
          role: targetRole,
          stlId,
          balance: Number(balance) || 0,
        });
      }

      onSaved();
      onClose();
    } catch (err) {
      console.error('Error saving member:', err);
      setErrorMsg('Failed to save details. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl max-w-md w-full overflow-hidden text-slate-900">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {roleLabel} Registry
            </p>
            <h3 className="font-display text-base font-bold text-slate-900 tracking-tight">
              {memberToEdit ? `Edit ${roleLabel}` : `Add ${roleLabel}`}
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
              <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {roleLabel} Name <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={`e.g. ${targetRole === 'TEAM_LEADER' ? 'Hasan Mahmud' : 'Faruk Hossain'}`}
                  required
                  autoFocus
                  className="w-full pl-9 pr-3 min-h-[40px] bg-white border border-slate-300 rounded-md text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20 focus:border-[#0F294A]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Phone Number (Optional)
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 017XXXXXXXX"
                  className="w-full pl-9 pr-3 min-h-[40px] bg-white border border-slate-300 rounded-md font-mono text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20 focus:border-[#0F294A]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Assigned Sub Team Leader (STL) <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <Shield className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={stlId}
                  onChange={(e) => setStlId(e.target.value)}
                  required
                  disabled={stls.length <= 1}
                  className="w-full pl-9 pr-3 min-h-[40px] bg-white border border-slate-300 rounded-md text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20 focus:border-[#0F294A] disabled:bg-slate-50 disabled:text-slate-700"
                >
                  {stls.length === 0 ? (
                    <option value="">No STL found — Create an STL first</option>
                  ) : (
                    stls.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.phone})
                      </option>
                    ))
                  )}
                </select>
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                Member wallet ledger is initialized automatically upon creation.
              </p>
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
              disabled={isSubmitting || stls.length === 0}
              className="min-h-[40px] px-5 text-xs font-semibold rounded-md bg-[#0F294A] hover:bg-[#1E3A5F] text-white transition-colors disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : memberToEdit ? 'Update Member' : `Add ${roleLabel}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
