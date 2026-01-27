
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Submission, User } from '../../types';
import { api } from '../../services/api';
import { ICONS } from '../../constants';

interface ReviewSubmissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  campaignId: string;
}

type Tab = 'Pending' | 'Approved' | 'Rejected';

const ReviewSubmissionsModal: React.FC<ReviewSubmissionsModalProps> = ({ isOpen, onClose, campaignId }) => {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>('Pending');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [campaignTitle, setCampaignTitle] = useState('Campaign Details');
  const [budgetInfo, setBudgetInfo] = useState({ approved: 0, total: 50 });
  const [creatorDetails, setCreatorDetails] = useState<User | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);

  // Load Data
  useEffect(() => {
    if (isOpen && campaignId) {
      loadSubmissions();
    }
  }, [isOpen, campaignId]);

  const loadSubmissions = async () => {
    setLoading(true);
    try {
      const data = await api.submissions.listByCampaign(campaignId);
      setSubmissions(data);
      
      if (data.length > 0) {
          setCampaignTitle(data[0].campaignSnapshot.title);
      }
      
      // Calculate stats
      const approvedCount = data.filter(s => s.status === 'Approved').length;
      setBudgetInfo({ approved: approvedCount, total: 50 }); // Assuming 50 is total slots

    } catch (e) {
      console.error("Failed to load submissions", e);
    } finally {
      setLoading(false);
    }
  };

  const filteredSubmissions = submissions.filter(s => s.status === activeTab);
  const currentSubmission = filteredSubmissions[currentIndex];

  // Fetch Creator Profile when current submission changes
  useEffect(() => {
      const fetchCreator = async () => {
          if (currentSubmission) {
              const user = await api.auth.getCurrentUser(currentSubmission.userId);
              setCreatorDetails(user);
          } else {
              setCreatorDetails(null);
          }
      };
      fetchCreator();
  }, [currentSubmission]);

  // Reset index when tab changes
  useEffect(() => {
      setCurrentIndex(0);
  }, [activeTab]);

  const handleAction = useCallback(async (action: 'approve' | 'reject' | 'skip') => {
    if (!currentSubmission) return;

    if (action === 'skip') {
        if (currentIndex < filteredSubmissions.length - 1) {
            setCurrentIndex(prev => prev + 1);
        } else {
            alert("End of list");
        }
        return;
    }

    try {
        if (action === 'approve') {
            const hasConnections = creatorDetails?.connectedAccounts && (creatorDetails.connectedAccounts.tiktok || creatorDetails.connectedAccounts.youtube || creatorDetails.connectedAccounts.instagram);
            
            if (hasConnections) {
                setIsPublishing(true);
                // Simulate Posting Delay
                await new Promise(resolve => setTimeout(resolve, 2000));
            }

            // Simulate Stats for the Approved Submission
            const submissionWithStats = {
                ...currentSubmission,
                socialPostUrl: 'https://tiktok.com/@creator/video/123456789',
                stats: {
                    views: 0, // Starts at 0
                    likes: 0,
                    shares: 0,
                    lastUpdated: new Date().toISOString()
                }
            };

            await api.submissions.approve(submissionWithStats);
            setSubmissions(prev => prev.map(s => s.id === currentSubmission.id ? { ...s, status: 'Approved', ...submissionWithStats } : s));
            setIsPublishing(false);

        } else if (action === 'reject') {
            await api.submissions.reject(currentSubmission);
            setSubmissions(prev => prev.map(s => s.id === currentSubmission.id ? { ...s, status: 'Rejected' } : s));
        }
        
        // Logic to stay on current index or move if the list shrinks
        if (currentIndex >= filteredSubmissions.length - 1) {
             setCurrentIndex(Math.max(0, filteredSubmissions.length - 2));
        }
    } catch (e) {
        console.error("Action failed", e);
        setIsPublishing(false);
    }
  }, [currentSubmission, currentIndex, filteredSubmissions.length, creatorDetails]);

  // Keyboard Shortcuts
  useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
          if (!isOpen || isPublishing) return;
          if (activeTab !== 'Pending') return;

          switch(e.key.toLowerCase()) {
              case 'a': handleAction('approve'); break;
              case 'r': handleAction('reject'); break;
              case 's': handleAction('skip'); break;
              case 'arrowright': handleAction('skip'); break;
              case 'arrowleft': setCurrentIndex(prev => Math.max(0, prev - 1)); break;
              case 'escape': onClose(); break;
          }
      };

      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, activeTab, handleAction, onClose, isPublishing]);

  if (!isOpen) return null;

  const counts = {
      Pending: submissions.filter(s => s.status === 'Pending').length,
      Approved: submissions.filter(s => s.status === 'Approved').length,
      Rejected: submissions.filter(s => s.status === 'Rejected').length,
  };

  const isTikTokConnected = creatorDetails?.connectedAccounts?.tiktok;
  const isYouTubeConnected = creatorDetails?.connectedAccounts?.youtube;
  const isInstagramConnected = creatorDetails?.connectedAccounts?.instagram;

  return (
    <div className="fixed inset-0 bg-[#050508] z-50 flex flex-col overflow-hidden">
      {/* Header */}
      <header className="h-16 border-b border-slate-800 flex items-center justify-between px-6 bg-[#0D0D14]">
        <div>
             <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                 <span>My campaigns</span>
                 <span>▶</span>
                 <span>Campaign details</span>
             </div>
             <h1 className="text-xl font-bold text-white">{campaignTitle}</h1>
        </div>
        
        <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 bg-slate-800/50 px-3 py-1.5 rounded-lg text-sm text-slate-300">
                <span>{budgetInfo.approved}</span>
                <span className="text-slate-500">/</span>
                <span>{budgetInfo.total}</span>
                <span className="ml-1">{ICONS.credits}</span>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-slate-800 rounded-full text-slate-400 hover:text-white">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
         {/* Left Side - Info & Controls */}
         <div className="w-7/12 flex flex-col p-8 border-r border-slate-800 overflow-y-auto">
             
             {/* Tabs */}
             <div className="flex items-center gap-6 mb-8 border-b border-slate-800">
                 {(['Pending', 'Approved', 'Rejected'] as Tab[]).map(tab => (
                     <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`pb-3 px-1 text-sm font-medium transition-colors relative ${activeTab === tab ? 'text-white' : 'text-slate-500 hover:text-slate-300'}`}
                     >
                         {tab === 'Pending' ? 'New' : tab} <span className="ml-1 text-xs bg-slate-800 px-1.5 py-0.5 rounded-full text-slate-400">{counts[tab]}</span>
                         {activeTab === tab && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-purple-500"></div>}
                     </button>
                 ))}
             </div>

            {loading ? (
                <div className="flex-1 flex items-center justify-center text-slate-500">Loading...</div>
            ) : !currentSubmission ? (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
                    <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mb-4 text-3xl">🎉</div>
                    <p className="text-lg font-medium text-white">No submissions in this list.</p>
                    <p className="text-sm">Great job reviewing!</p>
                </div>
            ) : (
                <div className="flex-1 flex flex-col">
                    {/* Creator Card */}
                    <div className="bg-[#111119] border border-slate-800 rounded-2xl p-6 mb-8">
                        <div className="flex items-center gap-4 mb-6">
                            <img 
                                src={`https://i.pravatar.cc/150?u=${currentSubmission.userId}`} 
                                alt="Creator" 
                                className="w-16 h-16 rounded-full border-2 border-slate-700" 
                            />
                            <div className="flex-1">
                                <h2 className="text-2xl font-bold text-white mb-1">
                                    {creatorDetails?.name || `user_creator_${currentSubmission.userId.slice(-4)}`}
                                </h2>
                                <p className="text-slate-400 text-sm">Content Creator • Joined Oct 2024</p>
                            </div>
                            
                            {/* Connected Accounts Badges */}
                            <div className="flex flex-col gap-2">
                                {isTikTokConnected ? (
                                    <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 rounded-lg text-xs border border-slate-700">
                                        <span className="w-2 h-2 rounded-full bg-green-400"></span>
                                        <span className="text-white font-medium">TikTok Connected</span>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-800/50 rounded-lg text-xs border border-slate-800 text-slate-500">
                                        <span className="w-2 h-2 rounded-full bg-slate-600"></span>
                                        <span>No TikTok</span>
                                    </div>
                                )}
                                
                                {isYouTubeConnected && (
                                    <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 rounded-lg text-xs border border-slate-700">
                                        <span className="w-2 h-2 rounded-full bg-green-400"></span>
                                        <span className="text-white font-medium">YouTube Connected</span>
                                    </div>
                                )}

                                {isInstagramConnected && (
                                    <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 rounded-lg text-xs border border-slate-700">
                                        <span className="w-2 h-2 rounded-full bg-green-400"></span>
                                        <span className="text-white font-medium">Instagram Connected</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-8">
                            <div>
                                <p className="text-slate-400 text-sm mb-1">Totally reached</p>
                                <p className="text-3xl font-bold text-white">1,453,654</p>
                                <p className="text-xs text-slate-500 mt-1">Views across all platforms</p>
                            </div>
                            <div>
                                <p className="text-slate-400 text-sm mb-1">Trusted by</p>
                                <p className="text-3xl font-bold text-white">145</p>
                                <p className="text-xs text-slate-500 mt-1">Artists</p>
                            </div>
                        </div>
                    </div>

                    {/* Action Bar */}
                    {activeTab === 'Pending' ? (
                        <div className="mt-auto flex items-center gap-4">
                            <div className="flex-1 flex items-center gap-4">
                                <button 
                                    onClick={() => handleAction('skip')}
                                    disabled={isPublishing}
                                    className="flex items-center justify-center gap-3 px-6 py-4 rounded-xl bg-[#191924] text-slate-300 font-semibold hover:bg-slate-800 transition-colors w-1/3 disabled:opacity-50"
                                >
                                    <span>Skip</span>
                                    <span className="bg-slate-700 px-2 py-0.5 rounded text-xs font-mono">S</span>
                                </button>
                                
                                <button 
                                    onClick={() => handleAction('reject')}
                                    disabled={isPublishing}
                                    className="flex items-center justify-center gap-3 px-6 py-4 rounded-xl bg-[#191924] border border-slate-800 text-slate-300 font-semibold hover:border-red-500/50 hover:bg-red-900/10 hover:text-red-400 transition-all w-1/3 disabled:opacity-50"
                                >
                                    <span>Reject</span>
                                    <span className="bg-slate-800 px-2 py-0.5 rounded text-xs font-mono">R</span>
                                </button>

                                <button 
                                    onClick={() => handleAction('approve')}
                                    disabled={isPublishing}
                                    className="flex items-center justify-center gap-3 px-6 py-4 rounded-xl bg-[#CE3BF9] hover:bg-[#b032d6] text-white font-bold transition-all w-1/3 disabled:opacity-50 relative overflow-hidden"
                                >
                                    {isPublishing ? (
                                        <div className="flex items-center gap-2">
                                            <div className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin"></div>
                                            <span>Publishing...</span>
                                        </div>
                                    ) : (
                                        <>
                                            <span className="flex flex-col items-start leading-tight">
                                                <span>{isTikTokConnected || isYouTubeConnected || isInstagramConnected ? 'Approve & Post' : 'Approve'}</span>
                                                {(isTikTokConnected || isYouTubeConnected || isInstagramConnected) && <span className="text-[9px] opacity-80 font-normal">Auto-publish enabled</span>}
                                            </span>
                                            <span className="bg-white/20 px-2 py-0.5 rounded text-xs font-mono text-white">A</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="mt-auto p-4 bg-[#191924] rounded-xl border border-slate-800 text-center">
                            <p className="text-slate-400">This submission has been <span className={`font-bold ${activeTab === 'Approved' ? 'text-green-400' : 'text-red-400'}`}>{activeTab}</span>.</p>
                        </div>
                    )}
                </div>
            )}
         </div>

         {/* Right Side - Phone View */}
         <div className="w-5/12 bg-[#0A0A0F] flex flex-col items-center justify-center relative">
            <div className="absolute top-8 right-8">
                 <div className="w-10 h-10 rounded-full bg-purple-600 flex items-center justify-center text-white font-bold shadow-lg">
                     L
                 </div>
            </div>

             {currentSubmission ? (
                <div className="relative w-[320px] h-[640px] bg-black rounded-[3rem] border-8 border-[#1a1a23] shadow-2xl overflow-hidden group">
                    {/* Notch */}
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-6 bg-[#1a1a23] rounded-b-xl z-20"></div>
                    
                    {/* Download Button (Debugger) */}
                    {currentSubmission.videoUrl && (
                        <a 
                            href={currentSubmission.videoUrl} 
                            download={`submission_${currentSubmission.id}.mp4`}
                            className="absolute top-8 right-4 z-50 p-2 bg-black/60 text-white rounded-full hover:bg-purple-600 transition-colors backdrop-blur-md"
                            title="Download video to verify audio"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                        </a>
                    )}

                    {/* Video Content */}
                    {currentSubmission.videoUrl ? (
                         <video 
                            src={currentSubmission.videoUrl}
                            className="w-full h-full object-cover"
                            controls
                            autoPlay
                            loop
                            playsInline
                            muted={false}
                            preload="auto"
                            key={currentSubmission.videoUrl} 
                            ref={(el) => { if(el) el.volume = 1.0; }} 
                         />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center bg-slate-900 text-slate-500">
                            No video data available
                        </div>
                    )}

                    {/* Fake UI Overlay */}
                    <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent pt-20 pointer-events-none">
                         <div className="text-white text-sm font-bold mb-1">@{creatorDetails?.name ? creatorDetails.name.replace(/\s/g, '').toLowerCase() : `user_{user_${currentSubmission.userId.slice(-4)}}`}</div>
                         <div className="text-white/80 text-xs mb-4">Loving this new track! #{currentSubmission.campaignSnapshot.title.replace(/\s/g, '')} #fyp</div>
                         <div className="flex justify-between items-center text-white/60">
                             <div className="flex gap-4">
                                 <div className="w-6 h-6 rounded-full bg-white/20"></div>
                                 <div className="w-6 h-6 rounded-full bg-white/20"></div>
                             </div>
                             <div className="w-6 h-6 rounded-full bg-white/20"></div>
                         </div>
                    </div>
                </div>
             ) : (
                 <div className="w-[320px] h-[640px] rounded-[3rem] border-4 border-slate-800 flex items-center justify-center text-slate-600">
                     Select a submission
                 </div>
             )}
         </div>
      </div>
      
      {/* Footer Progress */}
      <div className="h-14 bg-[#111119] border-t border-slate-800 flex items-center px-8 gap-8">
          <div className="text-sm text-slate-300 font-medium whitespace-nowrap">
              {budgetInfo.approved}/{budgetInfo.total} Approved
          </div>
          <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
              <div 
                className="h-full bg-white rounded-full transition-all duration-500"
                style={{ width: `${(budgetInfo.approved / budgetInfo.total) * 100}%` }}
              ></div>
          </div>
          <button className="text-sm font-medium text-slate-300 hover:text-white flex items-center gap-2">
              Refill budget {ICONS.wallet}
          </button>
      </div>
    </div>
  );
};

export default ReviewSubmissionsModal;
