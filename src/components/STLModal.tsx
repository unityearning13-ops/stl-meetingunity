import React, { useState, useEffect } from 'react';
import { X, User, Phone, Lock, Eye, EyeOff } from 'lucide-react';
import { STL } from '../types';
import { createSTL, updateSTL } from '../services/firestoreService';

interface STLModalProps {
  isOpen: boolean;
  stlToEdit?: STL | null;
  parentStlId?: string;
  onClose: () => void;
  onSaved: (createdId?: string) => void;
}

export const STLModal: React.FC<STLModalProps> = ({
  isOpen,
  stlToEdit,
  parentStlId,
  onClose,
  onSaved,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (stlToEdit) {
      setName(stlToEdit.name);
      setPhone(stlToEdit.phone);
      setPassword(stlToEdit.password);
    } else {
      setName('');
      setPhone('');
      setPassword('');
    }
    setErrorMsg('');
  }, [stlToEdit, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Please enter STL Name.');
      return;
    }

    const finalPhone = phone.trim() || `017${Math.floor(10000000 + Math.random() * 90000000)}`;
    const finalPassword = password.trim() || 'stl1234';

    try {
      setIsSubmitting(true);
      setErrorMsg('');

      let createdId: string | undefined;
      if (stlToEdit) {
        await updateSTL(stlToEdit.id, {
          name: name.trim(),
          phone: finalPhone,
          password: finalPassword,
        });
      } else {
        createdId = await createSTL({
          name: name.trim(),
          phone: finalPhone,
          password: finalPassword,
          parentStlId,
        });
      }

      onSaved(createdId);
      onClose();
    } catch (err) {
      console.error('Error saving STL:', err);
      setErrorMsg('Failed to save STL account. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl max-w-md w-full overflow-hidden text-slate-900">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 tracking-tight">
              {stlToEdit ? 'Edit Sub Team Leader' : 'Create Sub Team Leader'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Name is required; phone and password auto-generate if omitted.
            </p>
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
                STL Name <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Md. Shahinur Rahman"
                  required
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
                  placeholder="017XXXXXXXX (auto-generated if blank)"
                  className="w-full pl-9 pr-3 min-h-[40px] bg-white border border-slate-300 rounded-md font-mono text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20 focus:border-[#0F294A]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password (Optional)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Defaults to stl1234 if blank"
                  className="w-full pl-9 pr-10 min-h-[40px] bg-white border border-slate-300 rounded-md font-mono text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F294A]/20 focus:border-[#0F294A]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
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
              className="min-h-[40px] px-5 text-xs font-semibold rounded-md bg-[#0F294A] hover:bg-[#1E3A5F] text-white transition-colors disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : stlToEdit ? 'Update STL' : 'Create STL'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
