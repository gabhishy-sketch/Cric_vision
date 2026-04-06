import React from 'react';

interface DeleteMatchDialogProps {
  onConfirm: () => void;
  onCancel: () => void;
  loading: boolean;
}

export function DeleteMatchDialog({ onConfirm, onCancel, loading }: DeleteMatchDialogProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="bg-gray-900 border border-dark-border rounded-xl p-6 w-full max-w-sm">
        <h2 className="text-xl font-bold text-white mb-4 text-center">⚠ Delete Match</h2>
        <p className="text-sm text-gray-400 mb-6 text-left">
          Deleting this match will permanently remove:
          <ul className="list-disc ml-5 mt-2">
            <li>Match scorecard</li>
            <li>Ball-by-ball history</li>
            <li>Player statistics</li>
            <li>Match timeline</li>
          </ul>
          <br/>
          This action cannot be undone.
        </p>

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
            onClick={onConfirm}
            disabled={loading}
            className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold transition disabled:opacity-50"
          >
            {loading ? 'Deleting...' : 'Delete Match'}
          </button>
        </div>
      </div>
    </div>
  );
}
