
import React from 'react';

interface DeleteConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isDeleting: boolean;
}

const DeleteConfirmationModal: React.FC<DeleteConfirmationModalProps> = ({ isOpen, onClose, onConfirm, isDeleting }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#111119] border border-slate-800 rounded-xl max-w-md w-full p-6 shadow-2xl relative transform scale-100 transition-all">
        <h3 className="text-xl font-bold text-white mb-2">Delete Campaign?</h3>
        
        <div className="mb-8">
            <p className="text-slate-300 mb-4">
                Are you sure you want to delete this campaign?
            </p>
            <div className="bg-red-500/5 border border-red-500/10 rounded-lg p-4">
                <ul className="text-sm text-slate-400 space-y-2">
                    <li className="flex items-start gap-2">
                        <span className="text-red-500 mt-0.5">•</span>
                        <span>The deletion is <span className="text-red-400 font-semibold">permanent</span>.</span>
                    </li>
                    <li className="flex items-start gap-2">
                        <span className="text-red-500 mt-0.5">•</span>
                        <span>The campaign <span className="text-slate-300">cannot be recovered</span>.</span>
                    </li>
                    <li className="flex items-start gap-2">
                        <span className="text-red-500 mt-0.5">•</span>
                        <span>You must <span className="text-slate-300">rebuild the campaign</span> if you delete it.</span>
                    </li>
                </ul>
            </div>
        </div>

        <div className="flex justify-end gap-3">
            <button 
                onClick={onClose}
                className="px-4 py-2.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors font-medium text-sm"
                disabled={isDeleting}
            >
                Cancel
            </button>
            <button 
                onClick={onConfirm}
                className="px-6 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-900/20 transition-all font-semibold text-sm flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={isDeleting}
            >
                {isDeleting ? (
                    <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        Deleting...
                    </>
                ) : 'Delete Campaign'}
            </button>
        </div>
      </div>
    </div>
  );
};

export default DeleteConfirmationModal;
