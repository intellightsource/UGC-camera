import React, { useMemo, useState, useEffect } from 'react';
import { Campaign, User, Submission, CampaignStatus } from '../../types';
import { ICONS } from '../../constants';
import { api } from '../../services/api';
import { DateRange } from '../CalendarFilter';

interface ArtistOverviewProps {
  user: User;
  campaigns: Campaign[];
  dateRange: DateRange;
  onRefillBudget: () => void;
  onPlay?: (campaign: Campaign) => void;
  activeCampaignId?: string;
  isPlaying?: boolean;
}

const parseReach = (reachStr: string): number => {
    if (!reachStr) return 0;
    const cleanStr = reachStr.toString().replace(/,/g, '');
    const lowerStr = cleanStr.toLowerCase();
    if (lowerStr.includes('k')) return parseFloat(lowerStr) * 1000;
    if (lowerStr.includes('m')) return parseFloat(lowerStr) * 1000000;
    return parseFloat(cleanStr) || 0;
};

const ArtistOverview: React.FC<ArtistOverviewProps> = ({ 
    user, 
    campaigns, 
    dateRange, 
    onRefillBudget, 
    onPlay,
    activeCampaignId,
    isPlaying
}) => {
  const [topSubmissions, setTopSubmissions] = useState<Submission[]>([]);

  // Calculate Aggregated Stats
  const activeCampaignsCount = useMemo(() => {
      return campaigns.filter(c => c.status === CampaignStatus.Active).length;
  }, [campaigns]);

  // Identify Top Performing Track
  const topCampaign = useMemo(() => {
      if (campaigns.length === 0) return null;
      return [...campaigns].sort((a, b) => parseReach(b.totalReach) - parseReach(a.totalReach))[0];
  }, [campaigns]);

  // Optimized Fetch
  useEffect(() => {
      const fetchTopSubmissions = async () => {
          try {
              let mySubs: Submission[] = [];
              
              if ((api.submissions as any).listByOwner) {
                  mySubs = await (api.submissions as any).listByOwner(user.id);
              } else {
                  const allSystemSubs = await (api.submissions as any).listAll();
                  const myCampaignIds = new Set(campaigns.map(c => c.id));
                  mySubs = allSystemSubs.filter((s: Submission) => myCampaignIds.has(s.campaignId));
              }

              // Filter by dateRange
              if (dateRange.start && dateRange.end) {
                  const start = new Date(dateRange.start); 
                  start.setHours(0, 0, 0, 0);
                  const end = new Date(dateRange.end); 
                  end.setHours(23, 59, 59, 999);
                  
                  mySubs = mySubs.filter(s => {
                      const d = new Date(s.submittedAt);
                      return d >= start && d <= end;
                  });
              }

              // Client-side sort for the top 4
              mySubs.sort((a: Submission, b: Submission) => {
                  const statusScore = (s: string) => (s === 'Approved' ? 2 : s === 'Pending' ? 1 : 0);
                  if (statusScore(a.status) !== statusScore(b.status)) {
                      return statusScore(b.status) - statusScore(a.status);
                  }
                  return 0;
              });

              setTopSubmissions(mySubs.slice(0, 4));
          } catch (e) {
              console.error("Failed to load overview submissions", e);
          }
      };
      
      fetchTopSubmissions();
  }, [campaigns, user.id, dateRange]);

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-12 md:pb-0">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Top Performing Track */}
            <div className="lg:col-span-2 bg-[#111119] border border-slate-800 rounded-2xl p-6">
                <div className="flex justify-between items-center mb-6">
                    <div className="flex items-center gap-2 text-slate-400">
                        {ICONS.musicNote}
                        <span className="text-sm font-semibold uppercase tracking-wider">Top Performing Track</span>
                    </div>
                </div>

                {topCampaign ? (
                    <div className="flex flex-col md:flex-row gap-6 group">
                        <div className="w-full md:w-48 h-48 rounded-xl overflow-hidden shadow-lg flex-shrink-0 relative group">
                            <img 
                                src={topCampaign.artworkUrl} 
                                alt={topCampaign.title} 
                                className="w-full h-full object-cover bg-slate-800"
                                loading="lazy"
                            />
                             {onPlay && (
                                <button 
                                    onClick={() => onPlay(topCampaign)}
                                    className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 md:opacity-0 transition-opacity"
                                >
                                    <div className="w-12 h-12 rounded-full bg-white text-black flex items-center justify-center shadow-xl">
                                        {(activeCampaignId === topCampaign.id && isPlaying) ? ICONS.pause : ICONS.play}
                                    </div>
                                </button>
                            )}
                        </div>
                        <div className="flex-1 flex flex-col justify-between">
                            <div>
                                <div className="flex items-center gap-3 mb-1">
                                    {onPlay && (
                                        <button 
                                            onClick={() => onPlay(topCampaign)}
                                            className="w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-full bg-slate-800 text-white hover:bg-slate-700 hover:scale-105 transition-all md:hidden"
                                        >
                                            {(activeCampaignId === topCampaign.id && isPlaying) ? ICONS.pause : ICONS.play}
                                        </button>
                                    )}
                                    <h2 className="text-2xl md:text-3xl font-bold text-white truncate">{topCampaign.title}</h2>
                                </div>
                                <p className="text-slate-400 mb-4">Artist: <span className="text-white font-medium">{topCampaign.artist}</span></p>
                                <div className="flex flex-wrap gap-2 text-xs mb-6">
                                    {topCampaign.genre?.map((g, i) => (
                                        <span key={i} className="px-3 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700">{g}</span>
                                    ))}
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4 md:gap-8 border-t border-slate-800 pt-6">
                                <div>
                                    <div className="text-xl md:text-2xl font-bold text-white tracking-tight">{topCampaign.totalReach || '0'}</div>
                                    <div className="text-[10px] md:text-xs text-slate-500 uppercase font-bold tracking-wider mt-1">Views Across Platforms</div>
                                </div>
                                <div className="border-l border-slate-800 pl-4 md:pl-8">
                                    <div className="text-xl md:text-2xl font-bold text-white tracking-tight">{50 - topCampaign.subsLeft}</div>
                                    <div className="text-[10px] md:text-xs text-slate-500 uppercase font-bold tracking-wider mt-1">Creators reached</div>
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="h-48 flex items-center justify-center text-slate-500 bg-[#0D0D14]/50 rounded-xl border border-dashed border-slate-800">
                        No active campaigns in this period.
                    </div>
                )}
            </div>

            <div className="space-y-6">
                {/* Budget Card */}
                <div className="bg-[#111119] border border-slate-800 rounded-2xl p-6 relative overflow-hidden flex flex-col justify-between h-full lg:h-auto">
                    <div className="mb-4">
                        <div className="flex items-center gap-2 text-slate-400 text-sm font-semibold uppercase tracking-wider mb-4">
                            <span>Campaigns and Budget</span>
                        </div>

                        <div className="flex gap-8 items-end mb-6">
                            <div>
                                <div className="text-3xl md:text-4xl font-bold text-white mb-1">{activeCampaignsCount}</div>
                                <div className="text-[10px] md:text-xs text-slate-500 font-bold uppercase tracking-wider">Active</div>
                            </div>
                            <div className="h-10 w-px bg-slate-800"></div>
                            <div>
                                <div className="text-3xl md:text-4xl font-bold text-white mb-1 flex items-baseline gap-1">
                                    <span className="text-xl md:text-2xl text-slate-400">$</span>
                                    {user.credits}
                                </div>
                                <div className="text-[10px] md:text-xs text-slate-500 font-bold uppercase tracking-wider">Credits</div>
                            </div>
                        </div>
                    </div>

                    <button 
                        onClick={onRefillBudget}
                        className="w-full bg-slate-800 hover:bg-slate-700 text-white text-sm py-3 px-4 rounded-xl transition-all flex items-center justify-between group active:scale-95"
                    >
                        <span className="text-slate-300 group-hover:text-white truncate">Boost exposure</span>
                        <span className="bg-[#CE3BF9] hover:bg-[#b032d6] text-white text-[10px] font-bold px-2 py-1 rounded-md transition-colors shadow-lg shadow-purple-900/20">REFILL</span>
                    </button>
                </div>

                {/* Top Creator List */}
                <div className="bg-[#111119] border border-slate-800 rounded-2xl p-6">
                    <div className="flex justify-between items-center mb-6">
                        <div className="flex items-center gap-2 text-slate-400 text-sm font-semibold uppercase tracking-wider">
                            <span>Recent Submissions</span>
                        </div>
                    </div>

                    <div className="space-y-3">
                        {topSubmissions.length > 0 ? (
                            topSubmissions.map((sub) => (
                                <div key={sub.id} className="flex items-center gap-3 group cursor-pointer p-2 rounded-xl hover:bg-slate-800/50 border border-transparent hover:border-slate-700 transition-all active:scale-[0.98]">
                                    <img 
                                        src={`https://i.pravatar.cc/150?u=${sub.userId}`} 
                                        alt="Creator" 
                                        className="w-10 h-10 rounded-full border-2 border-slate-800 group-hover:border-purple-500 transition-colors"
                                        loading="lazy"
                                    />
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                            <div className="text-sm font-bold text-white group-hover:text-purple-400 transition-colors truncate">user_{sub.userId.slice(-4)}</div>
                                            {sub.status === 'Pending' && <span className="text-[9px] font-bold bg-yellow-500/10 text-yellow-500 px-1.5 rounded uppercase border border-yellow-500/20">New</span>}
                                            {sub.status === 'Approved' && <span className="text-[9px] font-bold bg-green-500/10 text-green-500 px-1.5 rounded uppercase border border-green-500/20">OK</span>}
                                        </div>
                                        <div className="text-[10px] text-slate-500 truncate mt-0.5">
                                            Track: <span className="text-slate-400">{sub.campaignSnapshot.title}</span>
                                        </div>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="text-center text-slate-500 py-8 text-xs bg-[#0D0D14]/30 rounded-xl border border-dashed border-slate-800">
                                No submissions yet.
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    </div>
  );
};

export default ArtistOverview;