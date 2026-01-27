import React, { useState, useEffect } from 'react';
import { Campaign, Submission, CampaignStatus } from '../types';
import { ICONS } from '../constants';
import { api } from '../services/api';

interface CampaignDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  campaign: Campaign | null;
  onEdit: (campaign: Campaign) => void;
  onDelete: (campaignId: string) => void;
  onTogglePause: (campaignId: string) => void;
  onPlay?: (campaign: Campaign) => void;
  isPlaying?: boolean;
  onReviewSubmissions?: (campaignId: string) => void;
}

const CampaignDrawer: React.FC<CampaignDrawerProps> = ({ 
    isOpen, 
    onClose, 
    campaign, 
    onEdit, 
    onDelete, 
    onTogglePause,
    onPlay,
    isPlaying,
    onReviewSubmissions
}) => {
    const [activeTab, setActiveTab] = useState<'details' | 'submissions'>('details');
    const [submissions, setSubmissions] = useState<Submission[]>([]);
    const [isLoadingSubs, setIsLoadingSubs] = useState(false);
    const [isVisible, setIsVisible] = useState(false);
    const [refreshingId, setRefreshingId] = useState<string | null>(null);

    // Animation visibility handling
    useEffect(() => {
        if (isOpen) {
            setIsVisible(true);
            setActiveTab('details'); // Reset tab on open
        } else {
            const timer = setTimeout(() => setIsVisible(false), 300);
            return () => clearTimeout(timer);
        }
    }, [isOpen]);

    // Load submissions when tab changes to 'submissions'
    useEffect(() => {
        if (isOpen && campaign && activeTab === 'submissions') {
            const loadSubs = async () => {
                setIsLoadingSubs(true);
                try {
                    const data = await api.submissions.listByCampaign(campaign.id);
                    setSubmissions(data.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()));
                } catch (e) {
                    console.error("Failed to load submissions", e);
                } finally {
                    setIsLoadingSubs(false);
                }
            };
            loadSubs();
        }
    }, [isOpen, campaign, activeTab]);

    const handleRefreshStats = async (subId: string) => {
        setRefreshingId(subId);
        try {
            // Simulate network delay for effect
            await new Promise(resolve => setTimeout(resolve, 800));
            
            const updatedSub = await (api.submissions as any).refreshStats(subId);
            setSubmissions(prev => prev.map(s => s.id === subId ? updatedSub : s));
        } catch (e) {
            console.error("Failed to refresh stats", e);
        } finally {
            setRefreshingId(null);
        }
    };

    if (!isOpen && !isVisible) return null;
    if (!campaign) return null;

    const getStatusColor = (status: CampaignStatus) => {
        switch (status) {
            case CampaignStatus.Active: return 'bg-green-500 text-white';
            case CampaignStatus.Paused: return 'bg-yellow-500 text-white';
            case CampaignStatus.Completed: return 'bg-slate-500 text-white';
            default: return 'bg-slate-700 text-slate-300';
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex justify-end pointer-events-none overflow-hidden">
            {/* Backdrop */}
            <div 
                className={`absolute inset-0 bg-black/70 backdrop-blur-sm transition-opacity duration-300 pointer-events-auto ${isOpen ? 'opacity-100' : 'opacity-0'}`} 
                onClick={onClose}
            />

            {/* Drawer Panel */}
            <div 
                className={`pointer-events-auto relative w-full md:w-[600px] bg-[#111119] border-l border-slate-800 shadow-2xl flex flex-col h-full transition-transform duration-300 transform ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}
            >
                {/* Header */}
                <div className="p-4 md:p-6 border-b border-slate-800 bg-[#0D0D14] flex justify-between items-start">
                    <div className="flex-1 min-w-0 pr-4">
                        <div className="flex items-center gap-3 mb-2">
                            <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider ${getStatusColor(campaign.status)}`}>
                                {campaign.status}
                            </span>
                            <span className="text-slate-500 text-xs truncate">ID: {campaign.id.slice(-6)}</span>
                        </div>
                        <h2 className="text-xl md:text-2xl font-bold text-white leading-tight truncate">{campaign.title}</h2>
                        <p className="text-slate-400 text-sm mt-1 truncate">{campaign.artist}</p>
                    </div>
                    <button 
                        onClick={onClose}
                        className="p-3 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                    >
                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-slate-800 bg-[#111119]">
                    <button 
                        onClick={() => setActiveTab('details')}
                        className={`flex-1 py-4 text-sm font-bold transition-colors relative ${activeTab === 'details' ? 'text-white' : 'text-slate-500 hover:text-slate-300'}`}
                    >
                        Details
                        {activeTab === 'details' && <div className="absolute bottom-0 left-0 right-0 h-1 bg-purple-500"></div>}
                    </button>
                    <button 
                        onClick={() => setActiveTab('submissions')}
                        className={`flex-1 py-4 text-sm font-bold transition-colors relative ${activeTab === 'submissions' ? 'text-white' : 'text-slate-500 hover:text-slate-300'}`}
                    >
                        Submissions
                        {activeTab === 'submissions' && <div className="absolute bottom-0 left-0 right-0 h-1 bg-purple-500"></div>}
                    </button>
                </div>

                {/* Content Area */}
                <div className="flex-1 overflow-y-auto bg-[#111119] no-scrollbar">
                    {activeTab === 'details' ? (
                        <div className="p-4 md:p-6 space-y-6 md:space-y-8">
                            {/* Main Info */}
                            <div className="flex flex-col sm:flex-row gap-6 items-center sm:items-start">
                                <div className="flex flex-col gap-3 items-center w-full sm:w-auto">
                                    <img 
                                        src={campaign.artworkUrl} 
                                        alt={campaign.title} 
                                        className="w-40 h-40 sm:w-32 sm:h-32 rounded-xl object-cover bg-slate-800 shadow-xl"
                                    />
                                    {onPlay && (
                                        <button 
                                            onClick={() => onPlay(campaign)}
                                            className={`w-full py-3 sm:py-2 rounded-xl flex justify-center items-center gap-2 text-sm font-bold transition-all active:scale-95 ${isPlaying ? 'bg-purple-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'}`}
                                        >
                                            {isPlaying ? ICONS.pause : ICONS.play}
                                            {isPlaying ? 'Pause' : 'Play Snippet'}
                                        </button>
                                    )}
                                </div>
                                <div className="flex-1 w-full space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="bg-[#191924]/50 p-3 rounded-lg border border-slate-800">
                                            <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">Live Since</p>
                                            <p className="text-white text-sm font-medium">{campaign.liveSince}</p>
                                        </div>
                                        <div className="bg-[#191924]/50 p-3 rounded-lg border border-slate-800">
                                            <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">Type</p>
                                            <p className="text-white text-sm font-medium">{campaign.contentType}</p>
                                        </div>
                                        <div className="sm:col-span-2 bg-[#191924]/50 p-3 rounded-lg border border-slate-800">
                                            <p className="text-[10px] text-slate-500 uppercase font-bold mb-2">Target Platforms</p>
                                            <div className="flex flex-wrap gap-2 text-slate-300">
                                                {campaign.platforms.map(p => (
                                                    <span key={p} className="flex items-center gap-1.5 bg-slate-800 px-3 py-1 rounded-full text-xs capitalize border border-slate-700">
                                                        {ICONS[p]} {p}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                    
                                    {/* External Links */}
                                    {(campaign.spotifyUrl || campaign.soundcloudUrl) && (
                                        <div className="pt-2">
                                            <div className="flex flex-wrap gap-2">
                                                {campaign.spotifyUrl && (
                                                    <a 
                                                        href={campaign.spotifyUrl} 
                                                        target="_blank" 
                                                        rel="noopener noreferrer"
                                                        className="flex items-center gap-2 px-4 py-2 bg-[#1DB954]/10 text-[#1DB954] border border-[#1DB954]/20 hover:bg-[#1DB954]/20 rounded-full text-xs font-bold transition-colors"
                                                    >
                                                        {ICONS.spotify} Spotify
                                                    </a>
                                                )}
                                                {campaign.soundcloudUrl && (
                                                    <a 
                                                        href={campaign.soundcloudUrl} 
                                                        target="_blank" 
                                                        rel="noopener noreferrer"
                                                        className="flex items-center gap-2 px-4 py-2 bg-[#FF5500]/10 text-[#FF5500] border border-[#FF5500]/20 hover:bg-[#FF5500]/20 rounded-full text-xs font-bold transition-colors"
                                                    >
                                                        {ICONS.soundcloud} SoundCloud
                                                    </a>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Stats Grid */}
                            <div className="grid grid-cols-3 gap-3">
                                <div className="bg-[#191924] border border-slate-800 p-4 rounded-xl text-center">
                                    <div className="text-xl md:text-2xl font-bold text-white">{campaign.subsLeft}</div>
                                    <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider mt-1">Left</div>
                                </div>
                                <div className="bg-[#191924] border border-slate-800 p-4 rounded-xl text-center">
                                    <div className="text-xl md:text-2xl font-bold text-white">${campaign.budgetLeft}</div>
                                    <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider mt-1">Budget</div>
                                </div>
                                <div className="bg-[#191924] border border-slate-800 p-4 rounded-xl text-center">
                                    <div className="text-xl md:text-2xl font-bold text-white">{campaign.totalReach}</div>
                                    <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider mt-1">Reach</div>
                                </div>
                            </div>
                            
                            {/* Metadata */}
                            <div>
                                <h3 className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-3">Targeting & Vibe</h3>
                                <div className="flex flex-wrap gap-2">
                                    {campaign.genre?.map((g, i) => (
                                        <span key={`g-${i}`} className="px-4 py-1.5 bg-slate-800 rounded-full text-xs font-medium text-slate-300 border border-slate-700">{g}</span>
                                    ))}
                                    {campaign.vibe?.map((v, i) => (
                                        <span key={`v-${i}`} className="px-4 py-1.5 bg-slate-800 rounded-full text-xs font-medium text-slate-300 border border-slate-700">{v}</span>
                                    ))}
                                </div>
                            </div>

                            {/* Actions Area */}
                            <div className="pt-6 border-t border-slate-800 pb-12 sm:pb-6">
                                <h3 className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-4">Management Actions</h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <button 
                                        onClick={() => onReviewSubmissions && onReviewSubmissions(campaign.id)}
                                        className="flex items-center justify-center gap-2 px-4 py-4 sm:py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl transition-all font-bold text-sm shadow-lg shadow-purple-900/20 active:scale-[0.98]"
                                    >
                                        {ICONS.videoCamera} Review Submissions
                                    </button>
                                    <button 
                                        onClick={() => onEdit(campaign)}
                                        className="flex items-center justify-center gap-2 px-4 py-4 sm:py-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl transition-all font-bold text-sm border border-slate-700 active:scale-[0.98]"
                                    >
                                        {ICONS.edit} Edit Details
                                    </button>
                                    <button 
                                        onClick={() => onTogglePause(campaign.id)}
                                        className="flex items-center justify-center gap-2 px-4 py-4 sm:py-3 bg-[#191924] border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white rounded-xl transition-all font-bold text-sm active:scale-[0.98]"
                                    >
                                        {campaign.status === CampaignStatus.Paused ? (
                                            <><span className="w-2 h-2 rounded-full bg-green-500"></span> Resume</>
                                        ) : (
                                            <><span className="w-2 h-2 rounded-full bg-yellow-500"></span> Pause Campaign</>
                                        )}
                                    </button>
                                    <button 
                                        onClick={() => onDelete(campaign.id)}
                                        className="flex items-center justify-center gap-2 px-4 py-4 sm:py-3 border border-red-900/30 bg-red-500/5 hover:bg-red-500/10 text-red-400 hover:text-red-300 rounded-xl transition-all font-bold text-sm active:scale-[0.98]"
                                    >
                                        Delete Campaign
                                    </button>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="p-4 md:p-6 pb-20 sm:pb-6">
                            {isLoadingSubs ? (
                                <div className="flex justify-center py-12">
                                    <div className="w-10 h-10 border-2 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
                                </div>
                            ) : submissions.length > 0 ? (
                                <div className="space-y-4">
                                    {/* Summary Header for Pending Actions */}
                                    {submissions.some(s => s.status === 'Pending') && (
                                        <div className="bg-purple-600/10 border border-purple-500/30 p-5 rounded-2xl flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
                                            <div className="flex-1">
                                                <h4 className="text-white font-bold text-sm uppercase tracking-wide">Approvals Pending</h4>
                                                <p className="text-xs text-purple-300 mt-1">
                                                    {submissions.filter(s => s.status === 'Pending').length} creators are waiting for your feedback.
                                                </p>
                                            </div>
                                            <button 
                                                onClick={() => onReviewSubmissions && onReviewSubmissions(campaign.id)}
                                                className="w-full sm:w-auto px-6 py-3 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-xl transition-all shadow-xl shadow-purple-900/40 active:scale-95"
                                            >
                                                Start Reviewing
                                            </button>
                                        </div>
                                    )}

                                    <div className="space-y-3">
                                        {submissions.map(sub => (
                                            <div key={sub.id} className="bg-[#191924] border border-slate-800 p-4 rounded-xl flex flex-col gap-4 hover:border-slate-600 transition-all group active:scale-[0.99]">
                                                <div className="flex items-center gap-4">
                                                    <div className="relative">
                                                        <img 
                                                            src={`https://i.pravatar.cc/150?u=${sub.userId}`} 
                                                            alt="User" 
                                                            className="w-12 h-12 rounded-full border-2 border-slate-700 bg-slate-800"
                                                        />
                                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-[#191924] rounded-full flex items-center justify-center p-0.5">
                                                            {sub.status === 'Approved' && <div className="w-full h-full bg-green-500 rounded-full shadow-lg shadow-green-900/40"></div>}
                                                            {sub.status === 'Pending' && <div className="w-full h-full bg-yellow-500 rounded-full animate-pulse shadow-lg shadow-yellow-900/40"></div>}
                                                            {sub.status === 'Rejected' && <div className="w-full h-full bg-red-500 rounded-full shadow-lg shadow-red-900/40"></div>}
                                                        </div>
                                                    </div>
                                                    
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex justify-between items-start">
                                                            <p className="text-sm font-bold text-white group-hover:text-purple-400 transition-colors truncate">user_{sub.userId.slice(-4)}</p>
                                                            <span className={`text-[9px] font-bold px-2 py-0.5 rounded uppercase border ${
                                                                sub.status === 'Approved' ? 'bg-green-500/10 text-green-400 border-green-500/20' :
                                                                sub.status === 'Rejected' ? 'bg-red-500/10 text-red-400 border-red-500/20' :
                                                                'bg-yellow-500/10 text-yellow-400 border-yellow-500/20'
                                                            }`}>
                                                                {sub.status}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs text-slate-500 mt-1 flex items-center gap-2">
                                                            <span>{new Date(sub.submittedAt).toLocaleDateString()}</span>
                                                            <span className="w-1 h-1 bg-slate-700 rounded-full"></span>
                                                            <span className="font-bold text-slate-400">${sub.amount.toFixed(2)}</span>
                                                        </p>
                                                    </div>

                                                    <button 
                                                        onClick={() => onReviewSubmissions && onReviewSubmissions(campaign.id)}
                                                        className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-lg border border-slate-700 transition-all active:scale-95"
                                                    >
                                                        {sub.status === 'Pending' ? 'Review' : 'View'}
                                                    </button>
                                                </div>

                                                {sub.status === 'Approved' && (
                                                    <div className="pt-3 border-t border-slate-800/50 flex justify-between items-center bg-black/20 p-2.5 rounded-lg -mx-1 -mb-1">
                                                        <div className="flex items-center gap-4 text-xs">
                                                            <div className="flex items-center gap-1.5 text-slate-400">
                                                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                                                                <span className="font-bold text-white">{sub.stats?.views || 0}</span>
                                                            </div>
                                                            <div className="flex items-center gap-1.5 text-slate-400">
                                                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg>
                                                                <span className="font-bold text-white">{sub.stats?.likes || 0}</span>
                                                            </div>
                                                        </div>
                                                        
                                                        <div className="flex items-center gap-2">
                                                            <button 
                                                                onClick={(e) => { e.stopPropagation(); handleRefreshStats(sub.id); }}
                                                                disabled={refreshingId === sub.id}
                                                                className={`p-1.5 rounded-full hover:bg-slate-700 text-slate-400 transition-all ${refreshingId === sub.id ? 'animate-spin text-purple-400' : 'active:scale-90'}`}
                                                            >
                                                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                                                            </button>
                                                            
                                                            {sub.socialPostUrl && (
                                                                <a href={sub.socialPostUrl} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} className="text-[10px] font-bold uppercase tracking-wider text-purple-400 hover:text-purple-300 flex items-center gap-1.5 pl-2 border-l border-slate-800">
                                                                    Live {ICONS.externalLink}
                                                                </a>
                                                            )}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center py-16 text-slate-500 bg-[#0D0D14]/50 rounded-2xl border-2 border-dashed border-slate-800">
                                    <div className="mb-3 inline-flex p-4 bg-slate-800/50 rounded-full text-slate-400 shadow-xl shadow-black/20">
                                        {ICONS.videoCamera}
                                    </div>
                                    <p className="font-bold text-white text-lg">No submissions yet</p>
                                    <p className="text-sm mt-1 px-8 text-slate-400">Creators will see your campaign in the Discover tab soon!</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CampaignDrawer;