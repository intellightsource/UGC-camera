
import React from 'react';
import { User, UserRole } from '../types';
import ArtistDashboard from './artist/ArtistDashboard';
import CreatorDashboard from './creator/CreatorDashboard';

interface DashboardProps {
    user: User;
    onLogout: () => void;
    onUpdateCredits: (amount: number) => void;
}

const Dashboard: React.FC<DashboardProps> = ({ user, onLogout, onUpdateCredits }) => {
  // Strict routing based on Role
  if (user.role === UserRole.Creator) {
    return <CreatorDashboard user={user} onLogout={onLogout} />;
  }

  if (user.role === UserRole.Musician || user.role === UserRole.Admin) {
    return <ArtistDashboard user={user} onLogout={onLogout} onUpdateCredits={onUpdateCredits} />;
  }

  // Fallback for invalid state
  return (
     <div className="flex flex-col items-center justify-center min-h-screen bg-[#0D0D14] text-slate-400">
         <p className="mb-4">Invalid configuration for role: {user.role}</p>
         <button onClick={onLogout} className="px-4 py-2 bg-slate-800 rounded text-white hover:bg-slate-700 transition-colors">Logout</button>
     </div>
  );
};

export default Dashboard;
