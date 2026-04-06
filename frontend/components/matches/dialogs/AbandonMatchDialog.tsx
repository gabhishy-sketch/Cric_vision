import React, { useState } from 'react';

interface AbandonMatchDialogProps {
  onConfirm: (reason: string) => void;
  onCancel: () => void;
  loading: boolean;
}

export function AbandonMatchDialog({ onConfirm, onCancel, loading }: AbandonMatchDialogProps) {
  const [reason, setReason] = useState('Rain');
  const reasons = ['Drinks', 'Lunch', 'Rain', 'Stumps', 'Timed Out', 'Other'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="bg-gray-900 border border-dark-border rounded-xl p-6 w-full max-w-sm">
        <h2 className="text-xl font-bold text-white mb-4 text-center">Abandon Match</h2>
        <p className="text-sm text-gray-400 mb-6 text-center">
          Are you sure you want to abandon this match? This action cannot be reversed.
        </p>

        <label className="block text-sm font-medium text-gray-300 mb-2">Select Reason</label>
        <select 
          value={reason} 
          onChange={(e) => setReason(e.target.value)}
          className="w-full bg-gray-800 border-none rounded-lg p-3 text-white mb-6"
        >
          {reasons.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>

        <div className="flex gap-4">
          <button 
            type="button" 
            onClick={onCancel}
            disabled={loading}
            className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 text-white rounded-lg font-bold transition"
          >
            Cancel
          </button>
          <button 
            type="button" 
            onClick={() => onConfirm(reason)}
            disabled={loading}
            className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold transition disabled:opacity-50"
          >
            {loading ? 'Abandoning...' : 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
}
