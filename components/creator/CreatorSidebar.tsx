
import React from 'react';
import { ICONS } from '../../constants';
import { User } from '../../types';

interface CreatorSidebarProps {
  user: User;
  onLogout: () => void; // Kept in interface for prop compatibility
  currentView?: 'discover' | 'submissions' | 'wallet' | 'profile';
  onNavigate?: (view: 'discover' | 'submissions' | 'wallet' | 'profile') => void;
}

const CreatorSidebar: React.FC<CreatorSidebarProps> = ({ user, currentView = 'discover', onNavigate }) => {
  return (
    <aside className="fixed top-0 left-0 h-full z-30 w-64 bg-[#050508] flex flex-col p-4 border-r border-slate-800 hidden md:flex">
      <div className="flex-1">
        <div className="text-2xl font-bold text-white mb-10 ml-2">flockloop</div>
        <nav className="flex flex-col gap-2">
          <button 
            onClick={() => onNavigate?.('discover')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${currentView === 'discover' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
          >
            {ICONS.discover}
            <span>Discover</span>
          </button>
          <button 
            onClick={() => onNavigate?.('submissions')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${currentView === 'submissions' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
          >
            {ICONS.submissions}
            <span>My Submissions</span>
          </button>
          <button 
            onClick={() => onNavigate?.('wallet')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${currentView === 'wallet' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
          >
            {ICONS.wallet}
            <span>Wallet</span>
          </button>
        </nav>
      </div>
      <div className="mt-auto">
        <div 
          onClick={() => onNavigate?.('profile')}
          className={`flex items-center gap-3 p-2 rounded-lg hover:bg-slate-800 cursor-pointer transition-colors ${currentView === 'profile' ? 'bg-slate-800 border border-slate-700' : ''}`}
        >
           <img 
              src={user.avatarUrl || 'https://i.pravatar.cc/150'} 
              alt={user.name} 
              className="w-10 h-10 rounded-full object-cover" 
           />
           <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm text-white truncate">{user.name}</p>
              <p className="text-xs text-slate-400">{user.role}</p>
           </div>
           {ICONS.chevronRight}
        </div>
      </div>
    </aside>
  );
};

export default CreatorSidebar;
