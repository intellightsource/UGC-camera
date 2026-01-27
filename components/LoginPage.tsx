
import React, { useState, FormEvent } from 'react';
import { MOCK_USERS } from '../constants';

interface LoginPageProps {
  onLogin: (email: string, password: string) => Promise<boolean>;
  onSwitchToSignup: () => void;
}

const LoginPage: React.FC<LoginPageProps> = ({ onLogin, onSwitchToSignup }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const success = await onLogin(email, password);
    if (!success) {
      setError('Invalid email or password. Please try again.');
    }
  };
  
  const handleQuickLogin = (user: typeof MOCK_USERS[0]) => {
      setEmail(user.email);
      setPassword(user.password || '');
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-[#0D0D14] text-slate-200 font-sans p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-white tracking-tight">flockloop</h1>
            <p className="text-slate-400 mt-2">Welcome back! Please sign in to your account.</p>
        </div>
        <div className="bg-[#111119] rounded-xl border border-slate-800 p-8 shadow-2xl">
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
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
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-400 mb-1.5">Password</label>
              <input 
                type="password" 
                id="password" 
                value={password} 
                onChange={e => setPassword(e.target.value)} 
                className="w-full bg-[#191924] border border-slate-700 rounded-lg px-4 py-3 text-white placeholder-slate-600 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-colors" 
                placeholder="••••••••"
                required
              />
            </div>
            {error && <p className="text-red-400 text-sm text-center bg-red-500/10 p-2 rounded">{error}</p>}
            
            <button 
              type="submit" 
              className="w-full mt-2 px-4 py-3.5 rounded-lg bg-[#CE3BF9] hover:bg-[#b032d6] text-white font-bold transition-all"
            >
              Log In
            </button>

            <button
                type="button"
                className="w-full px-4 py-3.5 rounded-lg border border-slate-700 text-white font-semibold hover:bg-slate-800 transition-colors"
                onClick={onSwitchToSignup}
            >
                Sign Up
            </button>
            
            <div className="text-center mt-2">
                <span className="text-sm text-slate-500 cursor-not-allowed opacity-70">Forgot password?</span>
            </div>
          </form>

           {/* Hidden Dev Tools / Quick Login - Kept for testing convenience but made subtle */}
           <div className="mt-8 pt-6 border-t border-slate-800/50">
                <p className="text-center text-xs text-slate-600 mb-3 uppercase tracking-wider font-semibold">Dev Quick Login</p>
                <div className="grid grid-cols-3 gap-2">
                    {MOCK_USERS.map(user => (
                        <button 
                            key={user.id}
                            onClick={() => handleQuickLogin(user)}
                            className="text-[10px] text-center py-2 px-1 rounded-md bg-slate-800/50 text-slate-400 hover:bg-slate-700 hover:text-white transition-colors border border-slate-800"
                        >
                            {user.role}
                        </button>
                    ))}
                </div>
           </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;