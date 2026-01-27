
import React, { useState, useRef } from 'react';
import { User } from '../types';
import { api } from '../services/api';
import { generateFlamingoUsername } from '../constants';

interface MusicOwnerOnboardingProps {
  user: User;
  onComplete: (user: User) => void;
  onBack?: () => void;
  onChangeUserType?: () => void;
}

const MusicOwnerOnboarding: React.FC<MusicOwnerOnboardingProps> = ({ user, onComplete, onBack, onChangeUserType }) => {
  const [step, setStep] = useState(1);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAvatarSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
          const file = e.target.files[0];
          const reader = new FileReader();
          reader.onload = (ev) => {
              if (ev.target?.result) setAvatarUrl(ev.target.result as string);
          };
          reader.readAsDataURL(file);
      }
  };

  const handleNextStep2 = () => {
      setStep(3);
  };

  const handleBack = () => {
    if (step > 1) {
        setStep(step - 1);
    }
  };

  const handleFinalize = async () => {
      setIsSaving(true);
      
      // Fallback Logic
      const finalDisplayName = displayName.trim() || generateFlamingoUsername();
      const finalBio = bio.trim() || "New to Flockloop, lining up the next hit.";

      try {
          // Update profile with data and set onboarding flag to true
          const updatedUser = await api.auth.updateProfile(user.id, {
              name: finalDisplayName,
              bio: finalBio,
              avatarUrl: avatarUrl || user.avatarUrl || 'https://i.pravatar.cc/150', // Default if skipped
              hasCompletedOnboarding: true
          });
          onComplete(updatedUser);
      } catch (e) {
          console.error("Failed to complete onboarding", e);
          setIsSaving(false);
      }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-[#0D0D14] text-slate-200 font-sans p-4">
      <div className="w-full max-w-lg bg-[#111119] rounded-xl border border-slate-800 p-8 shadow-2xl relative overflow-hidden">
        
        {/* Progress Bar */}
        <div className="absolute top-0 left-0 w-full h-1 bg-slate-800">
            <div 
                className="h-full bg-purple-500 transition-all duration-500"
                style={{ width: `${(step / 3) * 100}%` }}
            ></div>
        </div>

        {/* Back Button - Only shows from step 2 onwards */}
        {step > 1 && (
            <button 
                onClick={handleBack} 
                className="absolute top-6 left-6 text-slate-500 hover:text-white transition-colors flex items-center gap-1 text-sm font-medium z-10"
            >
                <span>←</span> Back
            </button>
        )}
        
        {/* Change User Type Link */}
        {onChangeUserType && step <= 2 && (
            <div className="absolute top-6 right-6 z-10 group">
                <button onClick={onChangeUserType} className="text-xs text-slate-500 hover:text-white underline decoration-slate-700 hover:decoration-white transition-all">
                    Change user type
                </button>
                <div className="absolute right-0 top-full mt-2 w-48 bg-slate-800 text-slate-300 text-[10px] p-2 rounded shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                    Picked the wrong account type? Switch and restart signup.
                </div>
            </div>
        )}

        {/* STEP 1: WELCOME */}
        {step === 1 && (
            <div className="animate-in fade-in slide-in-from-right-8 duration-300">
                <div className="text-center mb-8 pt-6">
                    <div className="w-16 h-16 bg-purple-600/20 rounded-full flex items-center justify-center mx-auto mb-6 text-purple-400">
                        <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-12v13c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z" /></svg>
                    </div>
                    <h2 className="text-3xl font-bold text-white mb-4">Welcome to Flockloop</h2>
                    <p className="text-slate-400 text-lg leading-relaxed">
                        We help you get your music into real content, made by real creators. 
                        You run campaigns where creators earn $1 for every video they post using your song.
                    </p>
                </div>
                <button 
                    onClick={() => setStep(2)}
                    className="w-full py-4 rounded-xl bg-white text-black font-bold text-lg hover:bg-slate-200 transition-colors"
                >
                    Next
                </button>
            </div>
        )}

        {/* STEP 2: PROFILE */}
        {step === 2 && (
            <div className="animate-in fade-in slide-in-from-right-8 duration-300">
                 <h2 className="text-3xl font-bold text-white mb-6 text-center pt-6">About You</h2>
                 
                 <div className="flex flex-col gap-6 mb-8">
                     <div className="flex justify-center">
                        <div 
                            className="w-24 h-24 rounded-full bg-slate-800 border-2 border-dashed border-slate-600 flex items-center justify-center cursor-pointer hover:border-purple-500 overflow-hidden relative group"
                            onClick={() => fileInputRef.current?.click()}
                        >
                            {avatarUrl ? (
                                <img src={avatarUrl} alt="Preview" className="w-full h-full object-cover" />
                            ) : (
                                <span className="text-slate-500 text-xs text-center px-2">Upload Photo</span>
                            )}
                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /></svg>
                            </div>
                        </div>
                        <input type="file" ref={fileInputRef} onChange={handleAvatarSelect} className="hidden" accept="image/*" />
                     </div>

                     <div>
                        <label className="block text-sm font-medium text-slate-400 mb-2">Display Name</label>
                        <input 
                            type="text" 
                            value={displayName} 
                            onChange={e => setDisplayName(e.target.value)}
                            placeholder="e.g. The Weeknd"
                            className="w-full bg-[#191924] border border-slate-700 rounded-lg px-4 py-3 text-white focus:border-purple-500 focus:outline-none"
                        />
                     </div>

                     <div>
                        <label className="block text-sm font-medium text-slate-400 mb-2">Short Bio</label>
                        <textarea 
                            value={bio} 
                            onChange={e => setBio(e.target.value)}
                            placeholder="Tell us a bit about your music..."
                            className="w-full bg-[#191924] border border-slate-700 rounded-lg px-4 py-3 text-white focus:border-purple-500 focus:outline-none min-h-[100px]"
                        />
                     </div>
                 </div>

                 <button 
                    onClick={handleNextStep2}
                    className="w-full py-4 rounded-xl bg-white text-black font-bold text-lg hover:bg-slate-200 transition-colors"
                >
                    Next
                </button>
            </div>
        )}

        {/* STEP 3: SUCCESS */}
        {step === 3 && (
            <div className="animate-in fade-in slide-in-from-right-8 duration-300 text-center">
                 <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-6 text-green-400 mt-6">
                    <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                </div>
                <h2 className="text-3xl font-bold text-white mb-4">You're all set.</h2>
                <p className="text-slate-400 text-lg leading-relaxed mb-8">
                    Launch your first campaign whenever you're ready. <br/>
                    You can add funds at any time to boost exposure.
                </p>
                
                <button 
                    onClick={handleFinalize}
                    disabled={isSaving}
                    className="w-full py-4 rounded-xl bg-[#CE3BF9] hover:bg-[#b032d6] text-white font-bold text-lg transition-all disabled:opacity-70 disabled:cursor-not-allowed"
                >
                    {isSaving ? 'Setting up...' : 'Go to Dashboard'}
                </button>
            </div>
        )}

      </div>
    </div>
  );
};

export default MusicOwnerOnboarding;
