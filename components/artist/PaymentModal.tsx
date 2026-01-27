
import React, { useState, useEffect } from 'react';
import { ICONS } from '../../constants';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (priceId: string) => Promise<void>;
}

// Packages configured as requested
const PACKAGES = [
    { 
        price: 100, 
        credits: 100, 
        creations: 50,
        label: 'Starter', 
        priceId: 'prod_TXjdjlKN9RJSM5' 
    },
    { 
        price: 500, 
        credits: 500, 
        creations: 250,
        label: 'Growth', 
        bonus: 'Most Popular', 
        priceId: 'prod_TXjgXres8ItXyR' 
    },
    { 
        price: 2000, 
        credits: 2000, 
        creations: 1000,
        label: 'Scale', 
        bonus: 'Best Value', 
        priceId: 'prod_TXjiSMhMeURXsY' 
    },
];

const PaymentModal: React.FC<PaymentModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [selectedPackage, setSelectedPackage] = useState(PACKAGES[1]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [step, setStep] = useState<'select' | 'processing' | 'error'>('select');
  const [errorMessage, setErrorMessage] = useState('');
  const [isVisible, setIsVisible] = useState(false);

  // Handle animation state
  useEffect(() => {
    if (isOpen) {
      setIsVisible(true);
      setStep('select');
    } else {
      const timer = setTimeout(() => setIsVisible(false), 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  if (!isOpen && !isVisible) return null;

  const handlePayment = async () => {
      setIsProcessing(true);
      setStep('processing');
      setErrorMessage('');
      
      try {
          await onSuccess(selectedPackage.priceId);
      } catch (e: any) {
          console.error(e);
          setIsProcessing(false);
          setStep('error');
          setErrorMessage(e.message || "Payment initialization failed.");
      }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end pointer-events-none">
      {/* Backdrop - Clickable */}
      <div 
        className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 pointer-events-auto ${isOpen ? 'opacity-100' : 'opacity-0'}`} 
        onClick={onClose}
      />

      {/* Right Drawer - Fixed Width on Desktop */}
      <div 
        className={`pointer-events-auto relative w-full md:w-[480px] bg-[#111119] border-l border-slate-800 shadow-2xl flex flex-col h-full transition-transform duration-300 transform ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}
      >
        {/* Header */}
        <div className="p-8 border-b border-slate-800 flex justify-between items-start bg-[#0D0D14]">
            <div>
                <h2 className="text-2xl font-bold text-white">Refill Budget</h2>
                <p className="text-slate-400 mt-1">Select a creation package to boost your reach.</p>
            </div>
            <button 
                onClick={onClose}
                className="p-2 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
            >
                ✕
            </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-8">
            {step === 'select' && (
                <div className="space-y-4">
                    {PACKAGES.map((pkg) => (
                        <div 
                            key={pkg.price}
                            onClick={() => setSelectedPackage(pkg)}
                            className={`relative p-6 rounded-xl border-2 cursor-pointer transition-all group ${selectedPackage.price === pkg.price ? 'border-purple-500 bg-purple-500/5 shadow-lg shadow-purple-900/10' : 'border-slate-800 hover:border-slate-600 bg-[#191924]'}`}
                        >
                            {pkg.bonus && (
                                <span className="absolute -top-3 right-6 bg-gradient-to-r from-pink-500 to-purple-500 text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wide shadow-md">
                                    {pkg.bonus}
                                </span>
                            )}
                            <div className="flex justify-between items-center mb-4">
                                <div className={`px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider ${selectedPackage.price === pkg.price ? 'bg-purple-500/20 text-purple-300' : 'bg-slate-800 text-slate-400'}`}>
                                    {pkg.label}
                                </div>
                                {selectedPackage.price === pkg.price && (
                                    <div className="w-5 h-5 rounded-full bg-purple-500 flex items-center justify-center shadow-lg">
                                        <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                                    </div>
                                )}
                            </div>
                            
                            <div className="flex items-baseline justify-between">
                                <div className="flex flex-col">
                                    <span className="text-3xl font-bold text-white tracking-tight">{pkg.creations}</span>
                                    <span className="text-sm text-slate-400 font-medium">Video Creations</span>
                                </div>
                                <div className="text-right">
                                    <span className="text-2xl font-bold text-white">${pkg.price}</span>
                                    <span className="block text-xs text-slate-500">USD</span>
                                </div>
                            </div>
                            
                            <div className="mt-4 pt-4 border-t border-slate-700/30 flex items-center gap-2 text-sm text-slate-400">
                                <div className="w-1.5 h-1.5 rounded-full bg-green-400"></div>
                                <span>Includes <strong>{pkg.credits}</strong> platform credits</span>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {step === 'processing' && (
                <div className="h-full flex flex-col items-center justify-center text-center p-8">
                    <div className="relative">
                        <div className="w-20 h-20 border-4 border-purple-500/30 border-t-purple-500 rounded-full animate-spin mb-8"></div>
                        <div className="absolute inset-0 flex items-center justify-center">
                            <svg className="w-8 h-8 text-purple-500" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z"/></svg>
                        </div>
                    </div>
                    <h3 className="text-2xl font-bold text-white mb-3">Connecting to Stripe</h3>
                    <p className="text-slate-400">Please wait while we redirect you to the secure checkout page.</p>
                </div>
            )}

            {step === 'error' && (
                <div className="h-full flex flex-col items-center justify-center text-center p-8">
                    <div className="w-24 h-24 bg-red-500/10 rounded-full flex items-center justify-center mb-6 border-2 border-red-500/50">
                        <svg className="w-12 h-12 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                    </div>
                    <h3 className="text-2xl font-bold text-white mb-3">Payment Failed</h3>
                    <p className="text-slate-400 mb-8">{errorMessage}</p>
                    <button 
                        onClick={() => setStep('select')}
                        className="w-full px-8 py-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold transition-colors border border-slate-700"
                    >
                        Try Again
                    </button>
                </div>
            )}
        </div>

        {/* Footer */}
        {step === 'select' && (
            <div className="p-8 bg-[#0D0D14] border-t border-slate-800">
                <div className="flex justify-between items-center mb-6">
                    <div>
                        <p className="text-slate-400 text-sm mb-1">Total due today</p>
                        <p className="text-xs text-slate-500">Secure transaction</p>
                    </div>
                    <span className="text-white font-bold text-3xl">${selectedPackage.price.toLocaleString()}</span>
                </div>
                <button 
                    onClick={handlePayment}
                    disabled={isProcessing}
                    className="w-full py-4 rounded-xl bg-[#CE3BF9] hover:bg-[#b032d6] text-white font-bold text-xl transition-all flex items-center justify-center gap-3 disabled:opacity-70 disabled:cursor-not-allowed hover:scale-[1.02] active:scale-[0.98]"
                >
                    {isProcessing ? 'Processing...' : 'Checkout with Stripe'}
                </button>
            </div>
        )}
      </div>
    </div>
  );
};

export default PaymentModal;
