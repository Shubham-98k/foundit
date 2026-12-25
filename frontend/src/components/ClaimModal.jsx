import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { X, ShieldAlert, Send, CheckCircle2 } from 'lucide-react';
import { createClaim } from '../api/claims';
import { useAuth } from '../context/AuthContext';

export const ClaimModal = ({ item, isOpen, onClose, onSuccess }) => {
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (!isOpen || !item) return null;

  const isOwner =
    user &&
    (item.reportedBy?._id === user.id || item.reportedBy === user.id);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Public Read, Private Write: Redirect if not logged in
    if (!isAuthenticated) {
      onClose();
      navigate('/login', { state: { from: location } });
      return;
    }

    if (isOwner) {
      setError('You cannot submit a claim for an item you reported.');
      return;
    }

    if (!message.trim() || message.length < 5) {
      setError('Please provide at least 5 characters explaining your claim proof.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await createClaim({
        item: item._id || item.id,
        message: message.trim(),
      });

      if (res.success) {
        setSuccess(true);
        setTimeout(() => {
          setSuccess(false);
          setMessage('');
          onClose();
          if (onSuccess) onSuccess();
        }, 1500);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Failed to submit claim. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-4">
          <span
            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold mb-2 ${
              item.type === 'Lost'
                ? 'bg-rose-100 text-rose-700'
                : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            Claiming {item.type} Item
          </span>
          <h3 className="text-xl font-bold text-slate-900 line-clamp-1">
            {item.title}
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Category: {item.category} • Reported by {item.reportedBy?.name || 'User'}
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success ? (
          <div className="py-8 text-center text-emerald-600">
            <CheckCircle2 className="w-12 h-12 mx-auto mb-2 text-emerald-500 animate-bounce" />
            <p className="text-base font-semibold">Claim Submitted Successfully!</p>
            <p className="text-xs text-slate-500 mt-1">
              The reporter will review your claim and contact you.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Proof of Ownership / Verification Details
              </label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe distinguishing marks, serial numbers, wallpapers, contents, or receipt details that prove ownership..."
                rows={4}
                required
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Note: Do not share sensitive passwords or private banking credentials.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || isOwner}
                className="flex items-center gap-1.5 px-5 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-200 transition-all disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'Submitting...' : 'Submit Claim'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default ClaimModal;
