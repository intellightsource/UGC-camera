
import React, { useState, FormEvent } from 'react';
import { UserRole } from '../types';

interface SignupPageProps {
  onSignup: (email: string, password: string, role: UserRole) => Promise<boolean>;
  onSwitchToLogin: () => void;
  initialEmail?: string;
}

const SignupPage: React.FC<SignupPageProps> = ({ onSignup, onSwitchToLogin, initialEmail }) => {
  const [email, setEmail] = useState(initialEmail || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<UserRole>(UserRole.Musician); // Default to Musician
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
    }

    if (password.length < 6) {
        setError("Password must be at least 6 characters.");
        return;
    }

    setLoading(true);
    try {
        const success = await onSignup(email, password, role);
        if (!success) {
            setError("Failed to create account. Email may be in use.");
        }
    } catch (e: any) {
        setError(e.message || "An error occurred.");
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-[#0D0D14] text-slate-200 font-sans p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-white tracking-tight">flockloop</h1>
            <p className="text-slate-400 mt-2">
                {role === UserRole.Creator 
                    ? "Get paid to create simple videos with new songs." 
                    : "Create your account to get started."}
            </p>
        </div>
        <div className="bg-[#111119] rounded-xl border border-slate-800 p-8 pt-12 shadow-2xl relative">
          
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            
            {/* Role Selection */}
            <div className="grid grid-cols-2 gap-2 bg-[#0A0A0F] p-1 rounded-lg mb-2">
                <button
                    type="button"
                    onClick={() => setRole(UserRole.Musician)}
                    className={`py-2 text-xs font-semibold rounded-md transition-colors ${role === UserRole.Musician ? 'bg-slate-700 text-white shadow-md' : 'text-slate-500 hover:text-slate-300'}`}
                >
                    I am a Music Owner
                </button>
                <button
                    type="button"
                    onClick={() => setRole(UserRole.Creator)}
                    className={`py-2 text-xs font-semibold rounded-md transition-colors ${role === UserRole.Creator ? 'bg-slate-700 text-white shadow-md' : 'text-slate-500 hover:text-slate-300'}`}
                >
                    I am a Content Creator
                </button>
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-400 mb-1.5">Email Address</label>
              <input 
                type="email" 
                id="email" 
                value={email} 
                onChange={e => setEmail(e.target.value)} 
                className="w-full bg-[#191924] border border-slate-700 rounded-lg px-4 py-3 text-white placeholder-slate-600 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-colors" 
                placeholder="you@example.com"
                required
              />
              <p className="text-[10px] text-slate-500 mt-1">
                  We’ll send important updates about payouts and campaigns here.
              </p>
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-400 mb-1.5">Password</label>
              <input 
                type="password" 
                id="password" 
                value={password} 
                onChange={e => setPassword(e.target.value)} 
                className="w-full bg-[#191924] border border-slate-700 rounded-lg px-4 py-3 text-white placeholder-slate-600 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-colors" 
                placeholder="Create a password"
                required
              />
            </div>
            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-slate-400 mb-1.5">Confirm Password</label>
              <input 
                type="password" 
                id="confirmPassword" 
                value={confirmPassword} 
                onChange={e => setConfirmPassword(e.target.value)} 
                className="w-full bg-[#191924] border border-slate-700 rounded-lg px-4 py-3 text-white placeholder-slate-600 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-colors" 
                placeholder="Confirm password"
                required
              />
            </div>

            {error && <p className="text-red-400 text-sm text-center bg-red-500/10 p-2 rounded">{error}</p>}
            
            <button 
              type="submit" 
              disabled={loading}
              className="w-full mt-2 px-4 py-3.5 rounded-lg bg-[#CE3BF9] hover:bg-[#b032d6] text-white font-bold transition-all disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {loading ? 'Creating Account...' : 'Create Account'}
            </button>

            <button
                type="button"
                className="w-full px-4 py-3.5 rounded-lg border border-slate-700 text-white font-semibold hover:bg-slate-800 transition-colors"
                onClick={onSwitchToLogin}
            >
                Back to Login
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default SignupPage;
