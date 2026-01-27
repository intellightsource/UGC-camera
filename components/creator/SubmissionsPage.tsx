
import React, { useState, useEffect } from 'react';
import { User, Submission } from '../../types';
import { api } from '../../services/api';
import { ICONS } from '../../constants';

interface SubmissionsPageProps {
  user: User;
}

const SubmissionsPage: React.FC<SubmissionsPageProps> = ({ user }) => {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [payoutToast, setPayoutToast] = useState<{show: boolean, amount: number}>({show: false, amount: 0});

  useEffect(() => {
    const loadSubmissions = async () => {
      try {
        const data = await api.submissions.list(user.id);
        // Sort by newest first
        setSubmissions(data.sort((a, b) => {
            return new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime();
        }));
      } catch (e) {
        console.error("Failed to load submissions", e);
      } finally {
        setIsLoading(false);
      }
    };
    loadSubmissions();
  }, [user.id]);

  // Auto-Payout & Auto-Approval Check
  useEffect(() => {
      if (submissions.length === 0) return;

      const checkDeadlines = async () => {
          let payoutTriggered = false;
          let totalPayout = 0;
          const updates: Promise<any>[] = [];

          const now = new Date().getTime();

          for (const sub of submissions) {
              const submittedTime = new Date(sub.submittedAt).getTime();
              const reviewDeadline = submittedTime + (14 * 24 * 60 * 60 * 1000); // 14 days
              
              const isExpired = now >= reviewDeadline;

              if (sub.status === 'Rejected') continue;

              // Case 1: Pending & Expired -> Auto Approve + Payout
              if (sub.status === 'Pending' && isExpired) {
                  // Chain: Approve -> Payout
                  const p = api.submissions.approve(sub).then(() => {
                      return (api.submissions as any).payout(sub);
                  });
                  updates.push(p);
                  payoutTriggered = true;
                  totalPayout += sub.amount;
              }
              // Case 2: Approved & Expired & Not Paid -> Payout
              else if (sub.status === 'Approved' && !sub.paidAt && isExpired) {
                  const p = (api.submissions as any).payout(sub);
                  updates.push(p);
                  payoutTriggered = true;
                  totalPayout += sub.amount;
              }
          }

          if (updates.length > 0) {
              await Promise.all(updates);
              // Reload local state to reflect changes
              const reloadedData = await api.submissions.list(user.id);
              setSubmissions(reloadedData.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()));
              
              if (payoutTriggered) {
                  setPayoutToast({ show: true, amount: totalPayout });
                  setTimeout(() => setPayoutToast({ show: false, amount: 0 }), 3000);
              }
          }
      };

      checkDeadlines();
  }, [submissions, user.id]);

  if (isLoading) {
    return <div className="flex justify-center items-center h-full text-slate-500 pt-32">Loading submissions...</div>;
  }

  const getStatusStyle = (status: string) => {
      if (status === 'Approved') return 'bg-green-500/10 text-green-400 border-green-500/20';
      if (status === 'Rejected') return 'bg-red-500/10 text-red-400 border-red-500/20';
      return 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20';
  };

  const getCountdownLabel = (deadline: number) => {
      const now = Date.now();
      const diff = deadline - now;
      if (diff <= 0) return "Processing...";

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

      if (days > 7) return "2 weeks";
      if (days === 7) return "1 week";
      if (days > 0) return `${days} day${days !== 1 ? 's' : ''}`;
      if (hours > 0) return `${hours} hour${hours !== 1 ? 's' : ''}`;
      return `${minutes || 1} minute${minutes !== 1 ? 's' : ''}`; // "1 minute" as final state per spec
  };

  return (
    <div className="p-4 md:p-8 animate-in fade-in duration-500 relative">
      
      {/* Payout Toast */}
      {payoutToast.show && (
          <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 z-50 bg-slate-800 border border-green-500/30 text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-4">
              <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center">
                  <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
              </div>
              <span className="font-medium text-sm">Paid, +${payoutToast.amount.toFixed(2)} added to Wallet</span>
          </div>
      )}

      {/* Desktop Table */}
      <div className="hidden md:block bg-[#111119] rounded-xl border border-slate-800 overflow-hidden">
        <table className="w-full text-left text-sm text-slate-400">
          <thead className="bg-[#191924] text-xs uppercase font-medium border-b border-slate-800">
            <tr>
              <th className="p-4">Campaign</th>
              <th className="p-4">Status</th>
              <th className="p-4">Date Submitted</th>
              <th className="p-4 text-right">Reward</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {submissions.length > 0 ? (
              submissions.map((sub) => {
                  const deadline = new Date(sub.submittedAt).getTime() + (14 * 24 * 60 * 60 * 1000);
                  const isPaid = !!sub.paidAt;
                  
                  return (
                    <tr key={sub.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <img 
                            src={sub.campaignSnapshot.artworkUrl} 
                            alt={sub.campaignSnapshot.title} 
                            className="w-10 h-10 rounded object-cover bg-slate-800" 
                          />
                          <div>
                            <div className="text-white font-medium">{sub.campaignSnapshot.title}</div>
                            <div className="text-xs">{sub.campaignSnapshot.artist}</div>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatusStyle(sub.status)}`}>
                          {sub.status}
                        </span>
                      </td>
                      <td className="p-4">
                        {new Date(sub.submittedAt).toLocaleDateString()}
                      </td>
                      <td className="p-4 text-right">
                        {sub.status === 'Rejected' ? (
                            <span></span>
                        ) : isPaid ? (
                            <span className="text-green-400 font-bold">+ ${sub.amount.toFixed(2)}</span>
                        ) : (
                            <div className="flex items-center justify-end gap-2 text-slate-400" title="Payout countdown">
                                <span>{ICONS.clock}</span>
                                <span>{getCountdownLabel(deadline)}</span>
                            </div>
                        )}
                      </td>
                    </tr>
                  );
              })
            ) : (
              <tr>
                <td colSpan={4} className="p-12 text-center">
                  <div className="flex flex-col items-center justify-center text-slate-500">
                    <div className="mb-4 p-4 bg-slate-800/50 rounded-full">{ICONS.videoCamera}</div>
                    <h3 className="text-white font-semibold mb-1">No submissions yet</h3>
                    <p className="text-sm">Go to Discover to create your first video!</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden flex flex-col gap-3">
          {submissions.length > 0 ? (
              submissions.map(sub => {
                  const deadline = new Date(sub.submittedAt).getTime() + (14 * 24 * 60 * 60 * 1000);
                  const isPaid = !!sub.paidAt;

                  return (
                      <div key={sub.id} className="bg-[#111119] border border-slate-800 rounded-xl p-4 flex gap-4">
                          <img 
                            src={sub.campaignSnapshot.artworkUrl} 
                            alt={sub.campaignSnapshot.title} 
                            className="w-16 h-16 rounded-lg object-cover bg-slate-800" 
                          />
                          <div className="flex-1 min-w-0 flex flex-col justify-between">
                              <div>
                                  <div className="flex justify-between items-start">
                                    <h4 className="text-white font-semibold truncate text-sm">{sub.campaignSnapshot.title}</h4>
                                    
                                    {/* Reward Display Mobile */}
                                    {sub.status === 'Rejected' ? null : isPaid ? (
                                        <span className="text-green-400 font-bold text-sm">+${sub.amount.toFixed(2)}</span>
                                    ) : (
                                        <div className="flex items-center gap-1.5 text-xs text-slate-400 bg-slate-800/50 px-2 py-1 rounded-lg">
                                            <span className="w-3 h-3">{ICONS.clock}</span>
                                            <span>{getCountdownLabel(deadline)}</span>
                                        </div>
                                    )}
                                  </div>
                                  <p className="text-xs text-slate-400 truncate">{sub.campaignSnapshot.artist}</p>
                              </div>
                              <div className="flex justify-between items-end mt-2">
                                  <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${getStatusStyle(sub.status)}`}>
                                      {sub.status}
                                  </span>
                                  <span className="text-[10px] text-slate-500">
                                      {new Date(sub.submittedAt).toLocaleDateString()}
                                  </span>
                              </div>
                          </div>
                      </div>
                  );
              })
          ) : (
              <div className="text-center py-12 text-slate-500 border border-dashed border-slate-800 rounded-xl">
                  <div className="mb-2 p-3 bg-slate-800/50 rounded-full inline-block">{ICONS.videoCamera}</div>
                  <p>No submissions yet.</p>
                  <p className="text-xs mt-1">Check the Discover tab.</p>
              </div>
          )}
      </div>
    </div>
  );
};

export default SubmissionsPage;
