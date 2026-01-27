
import React, { useState, useRef } from 'react';
import { User } from '../types';
import { api } from '../services/api';
import { ICONS, generateFlamingoUsername } from '../constants';

interface ContentCreatorOnboardingProps {
  user: User;
  onComplete: (user: User) => void;
  onBack?: () => void;
  onChangeUserType?: () => void;
}

const CONTENT_STYLES = ['Lifestyle/Vlogs', 'Comedy/Memes', 'Dance', 'Faceless', 'Beauty/Fashion', 'Gaming', 'Education'];

const ContentCreatorOnboarding: React.FC<ContentCreatorOnboardingProps> = ({ user, onComplete, onBack, onChangeUserType }) => {
  const [step, setStep] = useState(1);
  const [displayName, setDisplayName] = useState('');
  const [mainPlatform, setMainPlatform] = useState('TikTok');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [selectedStyles, setSelectedStyles] = useState<string[]>([]);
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

  const toggleStyle = (style: string) => {
      setSelectedStyles(prev => 
        prev.includes(style) 
            ? prev.filter(s => s !== style) 
            : [...prev, style]
      );
  };

  const handleNextStep1 = () => {
      setStep(2);
  };

  const handleNextStep2 = () => {
      // Avatar is optional
      setStep(3);
  };

  const handleNextStep3 = () => {
      // Styles are optional
      setStep(4);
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
      const finalBio = "Ready to create fun videos with new music.";

      try {
          const updatedUser = await api.auth.updateProfile(user.id, {
              name: finalDisplayName,
              bio: finalBio, // Only setting bio if user edits profile, but updateProfile supports partial
              mainPlatform: mainPlatform,
              contentStyles: selectedStyles,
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
                style={{ width: `${(step / 4) * 100}%` }}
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
        {onChangeUserType && step <= 1 && (
            <div className="absolute top-6 right-6 z-10 group">
                <button onClick={onChangeUserType} className="text-xs text-slate-500 hover:text-white underline decoration-slate-700 hover:decoration-white transition-all">
                    Change user type
                </button>
                <div className="absolute right-0 top-full mt-2 w-48 bg-slate-800 text-slate-300 text-[10px] p-2 rounded shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                    Picked the wrong account type? Switch and restart signup.
                </div>
            </div>
        )}

        {/* STEP 1: PUBLIC PROFILE */}
        {step === 1 && (
            <div className="animate-in fade-in slide-in-from-right-8 duration-300">
                 <div className="text-center mb-6 pt-6">
                    <h2 className="text-3xl font-bold text-white mb-2">Public Profile</h2>
                    <p className="text-slate-400">This is how artists and other creators will see you on Flockloop.</p>
                 </div>
                 
                 <div className="flex flex-col gap-6 mb-8">
                     <div>
                        <label className="block text-sm font-medium text-slate-400 mb-2">Display Name</label>
                        <input 
                            type="text" 
                            value={displayName} 
                            onChange={e => setDisplayName(e.target.value)}
                            placeholder="e.g. Miles Davis"
                            className="w-full bg-[#191924] border border-slate-700 rounded-lg px-4 py-3 text-white focus:border-purple-500 focus:outline-none placeholder-slate-600"
                            autoFocus
                        />
                     </div>

                     <div>
                        <label className="block text-sm font-medium text-slate-400 mb-2">Main Platform</label>
                        <div className="relative">
                            <select 
                                value={mainPlatform} 
                                onChange={e => setMainPlatform(e.target.value)}
                                className="w-full bg-[#191924] border border-slate-700 rounded-lg px-4 py-3 text-white focus:border-purple-500 focus:outline-none appearance-none cursor-pointer"
                            >
                                <option value="TikTok">TikTok</option>
                                <option value="Instagram">Instagram</option>
                                <option value="YouTube">YouTube</option>
                                <option value="Other">Other</option>
                            </select>
                            <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                {ICONS.chevronDown}
                            </div>
                        </div>
                     </div>
                 </div>

                 <button 
                    onClick={handleNextStep1}
                    className="w-full py-4 rounded-xl bg-white text-black font-bold text-lg hover:bg-slate-200 transition-colors"
                >
                    Next
                </button>
            </div>
        )}

        {/* STEP 2: AVATAR */}
        {step === 2 && (
            <div className="animate-in fade-in slide-in-from-right-8 duration-300 text-center">
                 <h2 className="text-3xl font-bold text-white mb-2 pt-6">Add a Photo</h2>
                 <p className="text-slate-400 mb-8">Add a face to your content. You can change this later in your profile.</p>
                 
                 <div className="flex justify-center mb-8">
                    <div 
                        className="w-32 h-32 rounded-full bg-slate-800 border-2 border-dashed border-slate-600 flex items-center justify-center cursor-pointer hover:border-purple-500 overflow-hidden relative group transition-colors"
                        onClick={() => fileInputRef.current?.click()}
                    >
                        {avatarUrl ? (
                            <img src={avatarUrl} alt="Preview" className="w-full h-full object-cover" />
                        ) : (
                            <div className="flex flex-col items-center gap-2 text-slate-500 group-hover:text-purple-400 transition-colors">
                                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                <span className="text-xs font-semibold">Upload</span>
                            </div>
                        )}
                        <input type="file" ref={fileInputRef} onChange={handleAvatarSelect} className="hidden" accept="image/*" />
                    </div>
                 </div>

                 <button 
                    onClick={handleNextStep2}
                    className="w-full py-4 rounded-xl bg-white text-black font-bold text-lg hover:bg-slate-200 transition-colors mb-4"
                >
                    {avatarUrl ? 'Next' : 'Skip for now'}
                </button>
            </div>
        )}

        {/* STEP 3: PREFERENCES */}
        {step === 3 && (
            <div className="animate-in fade-in slide-in-from-right-8 duration-300">
                 <div className="text-center mb-6 pt-6">
                    <h2 className="text-3xl font-bold text-white mb-2">Content Style</h2>
                    <p className="text-slate-400">What kind of content do you create?</p>
                 </div>
                 
                 <div className="flex flex-wrap gap-3 justify-center mb-8">
                     {CONTENT_STYLES.map(style => (
                         <button
                            key={style}
                            onClick={() => toggleStyle(style)}
                            className={`px-4 py-2 rounded-full border transition-all ${
                                selectedStyles.includes(style) 
                                ? 'bg-purple-600 border-purple-500 text-white shadow-lg shadow-purple-900/30' 
                                : 'bg-[#191924] border-slate-700 text-slate-400 hover:border-slate-500'
                            }`}
                         >
                             {style}
                         </button>
                     ))}
                 </div>

                 <button 
                    onClick={handleNextStep3}
                    className="w-full py-4 rounded-xl bg-white text-black font-bold text-lg hover:bg-slate-200 transition-colors mb-3"
                >
                    Next
                </button>
                <button 
                    onClick={handleNextStep3}
                    className="w-full py-2 text-slate-500 hover:text-white transition-colors text-sm font-medium"
                >
                    Skip for now
                </button>
            </div>
        )}

        {/* STEP 4: SUCCESS */}
        {step === 4 && (
            <div className="animate-in fade-in slide-in-from-right-8 duration-300 text-center py-4">
                 <div className="w-24 h-24 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-6 text-green-400 shadow-[0_0_30px_rgba(74,222,128,0.2)] mt-6">
                    <svg className="w-12 h-12" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                </div>
                <h2 className="text-3xl font-bold text-white mb-4">You're in!</h2>
                <p className="text-slate-400 text-lg leading-relaxed mb-8">
                    Start discovering music campaigns and creating content.
                </p>
                
                <button 
                    onClick={handleFinalize}
                    disabled={isSaving}
                    className="w-full py-4 rounded-xl bg-[#CE3BF9] hover:bg-[#b032d6] text-white font-bold text-lg transition-all disabled:opacity-70 disabled:cursor-not-allowed"
                >
                    {isSaving ? 'Finalizing...' : 'Go to Dashboard'}
                </button>
            </div>
        )}

      </div>
    </div>
  );
};

export default ContentCreatorOnboarding;
