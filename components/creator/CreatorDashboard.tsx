
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { User, Campaign, CampaignStatus } from '../../types';
import CreatorSidebar from './CreatorSidebar';
import CreatorHeader from './CreatorHeader';
import DiscoverPage from './DiscoverPage';
import SubmissionsPage from './SubmissionsPage';
import ArtistProfile from '../artist/ArtistProfile';
import CreatorProfile from './CreatorProfile';
import PlayerBar from '../PlayerBar';
import SubmitVideoModal from './SubmitVideoModal';
import { ICONS } from '../../constants';
import { api } from '../../services/api';
import { DateRange } from '../CalendarFilter';

interface CreatorDashboardProps {
    user: User;
    onLogout: () => void;
}

const CreatorDashboard: React.FC<CreatorDashboardProps> = ({ user, onLogout }) => {
  const [currentView, setCurrentView] = useState<'discover' | 'submissions' | 'wallet' | 'artist_profile' | 'profile'>('discover');
  const [selectedArtistId, setSelectedArtistId] = useState<string | null>(null);

  // Data State lifted from DiscoverPage
  const [allCampaigns, setAllCampaigns] = useState<Campaign[]>([]);
  const [isLoadingCampaigns, setIsLoadingCampaigns] = useState(true);
  const [dateRange, setDateRange] = useState<DateRange>(() => {
      const now = new Date();
      return {
          start: new Date(now.getFullYear(), now.getMonth(), 1),
          end: new Date(now.getFullYear(), now.getMonth() + 1, 0)
      };
  });

  // Global Player State
  const [activeCampaign, setActiveCampaign] = useState<Campaign | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const prefetchAudioRef = useRef<HTMLAudioElement | null>(null);
  const prefetchAudioUrlRef = useRef<string | null>(null);

  // Load campaigns
  useEffect(() => {
    const loadData = async () => {
        setIsLoadingCampaigns(true);
        try {
            const dbCampaigns = await api.campaigns.list();
            setAllCampaigns(dbCampaigns);
        } catch (e) {
            console.error("Failed to load campaigns", e);
        } finally {
            setIsLoadingCampaigns(false);
        }
    };
    loadData();
  }, []);

  useEffect(() => {
    const audioUrl = activeCampaign?.snippetAudioUrl || activeCampaign?.audioUrl;
    if (!audioUrl) return;
    if (prefetchAudioUrlRef.current === audioUrl) return;

    if (prefetchAudioRef.current) {
      prefetchAudioRef.current.src = '';
      prefetchAudioRef.current.load();
      prefetchAudioRef.current = null;
    }

    const audio = new Audio();
    audio.preload = 'auto';
    audio.crossOrigin = 'anonymous';
    audio.muted = true;
    audio.src = audioUrl;
    audio.load();

    prefetchAudioRef.current = audio;
    prefetchAudioUrlRef.current = audioUrl;

    return () => {
      if (prefetchAudioRef.current) {
        prefetchAudioRef.current.src = '';
        prefetchAudioRef.current.load();
        prefetchAudioRef.current = null;
      }
      prefetchAudioUrlRef.current = null;
    };
  }, [activeCampaign?.audioUrl, activeCampaign?.snippetAudioUrl]);

  const getSnippetDuration = (campaign: Campaign | null) => {
      if (!campaign) return 30;
      const start = campaign.snippetStart ?? 0;
      const end = campaign.snippetEnd ?? 30;
      return Math.max(1, end - start);
  };

  // Compute Filtered Playlist
  const playlist = useMemo(() => {
      return allCampaigns.filter(c => {
          // Filter: Must be Active
          if (c.status !== CampaignStatus.Active) return false;

          if (dateRange.start && dateRange.end) {
              // Fallback to epoch for legacy campaigns so they don't appear as "new"
              const created = c.createdAt ? new Date(c.createdAt) : new Date(0); 
              
              // Normalize start to beginning of day
              const start = new Date(dateRange.start);
              start.setHours(0,0,0,0);
              
              // Normalize end to end of day to be inclusive
              const end = new Date(dateRange.end);
              end.setHours(23,59,59,999);
              
              return created >= start && created <= end;
          }
          return true;
      });
  }, [allCampaigns, dateRange]);

  const handleViewArtist = (artistId: string) => {
      setSelectedArtistId(artistId);
      setCurrentView('artist_profile');
  };

  const handleBackToDiscover = () => {
      setCurrentView('discover');
      setSelectedArtistId(null);
  };

  // Playback Handlers
  const handlePlayToggle = (campaign?: Campaign) => {
      const target = campaign || activeCampaign;
      if (!target) return;

      if (activeCampaign?.id === target.id) {
          setIsPlaying(!isPlaying);
      } else {
          setActiveCampaign(target);
          setIsPlaying(true);
      }
  };

  const handleCampaignSelect = (campaign: Campaign, shouldPlay: boolean) => {
      setActiveCampaign(campaign);
      setIsPlaying(shouldPlay);
  };

  const handleNext = () => {
      if (!playlist.length || !activeCampaign) return;
      const currentIndex = playlist.findIndex(c => c.id === activeCampaign.id);
      if (currentIndex === -1) {
          setActiveCampaign(playlist[0]);
      } else {
          const nextIndex = (currentIndex + 1) % playlist.length;
          setActiveCampaign(playlist[nextIndex]);
      }
      setIsPlaying(true);
  };

  const handlePrevious = () => {
      if (!playlist.length || !activeCampaign) return;
      const currentIndex = playlist.findIndex(c => c.id === activeCampaign.id);
      if (currentIndex === -1) {
          setActiveCampaign(playlist[0]);
      } else {
          const prevIndex = (currentIndex - 1 + playlist.length) % playlist.length;
          setActiveCampaign(playlist[prevIndex]);
      }
      setIsPlaying(true);
  };
  
  // Handler for Skip button on DiscoverPage (moves current item to end of ALL campaigns list to persist order shift)
  const handleSkip = (campaignId: string) => {
      // Find the campaign
      const campaignToSkip = allCampaigns.find(c => c.id === campaignId);
      if (!campaignToSkip) return;

      // Reorder local list
      const newOrder = allCampaigns.filter(c => c.id !== campaignId);
      newOrder.push(campaignToSkip);
      setAllCampaigns(newOrder);

      // We need to determine the new active campaign based on the filtered view (playlist)
      // Since 'playlist' is derived from 'allCampaigns' (which we just updated), 
      // we need to calculate what the next filtered item would be.
      const newFiltered = newOrder.filter(c => {
        if (c.status !== CampaignStatus.Active) return false; 
        if (dateRange.start && dateRange.end) {
            // Fallback to epoch for legacy campaigns
            const created = c.createdAt ? new Date(c.createdAt) : new Date(0);
            const start = new Date(dateRange.start); start.setHours(0,0,0,0);
            const end = new Date(dateRange.end); end.setHours(23,59,59,999);
            return created >= start && created <= end;
        }
        return true;
      });

      if (newFiltered.length > 0) {
          setActiveCampaign(newFiltered[0]);
          setIsPlaying(true);
      }
  };

  const handleCreateOpen = (campaign?: Campaign) => {
      if (campaign) {
          setActiveCampaign(campaign);
      }
      if (!activeCampaign && !campaign) return;
      
      setIsPlaying(false); // Pause when opening modal
      setShowSubmitModal(true);
  };

  const handleSubmitVerification = async (videoFile: File) => {
      if (!activeCampaign) return;

      try {
          // Create Submission Record (Status: Pending)
          // The API will enforce status='Pending' internally
          // Note: We DO NOT decrement subsLeft here anymore. Subs are only decremented on Approval.
          await api.submissions.create({
              id: `sub-${Date.now()}`,
              userId: user.id,
              campaignId: activeCampaign.id,
              status: 'Pending', 
              submittedAt: new Date().toISOString(),
              amount: 1.00, // $1.00 Reward upon approval
              videoUrl: videoFile as any, 
              campaignSnapshot: {
                  title: activeCampaign.title,
                  artist: activeCampaign.artist,
                  artworkUrl: activeCampaign.artworkUrl
              }
          });

      } catch (e) {
          console.error("Failed to submit", e);
          alert("Submission failed. Please try again.");
      }
  };

  const getPageTitle = () => {
      switch(currentView) {
          case 'discover': return 'Discover Campaigns';
          case 'submissions': return 'My Submissions';
          case 'wallet': return 'Wallet';
          case 'profile': return 'My Profile';
          default: return 'Dashboard';
      }
  };

  return (
    <div className="min-h-screen bg-[#0D0D14] text-slate-200 font-sans relative pb-16 md:pb-0">
      {/* Desktop Sidebar */}
      <CreatorSidebar 
        user={user} 
        onLogout={onLogout} 
        currentView={currentView === 'artist_profile' ? 'discover' : currentView}
        onNavigate={(view) => setCurrentView(view)}
      />

      {/* Main Content */}
      <main 
        className="ml-0 md:ml-64 min-h-screen flex flex-col transition-[padding] duration-300"
        style={activeCampaign ? { paddingBottom: 'calc(var(--player-height, 0px) + 24px)' } : undefined}
      >
        {/* Persistent Header for Main Views */}
        {currentView !== 'artist_profile' && currentView !== 'profile' && (
            <CreatorHeader 
                title={getPageTitle()}
                points={user.points ?? 0}
                dateRange={currentView === 'discover' || currentView === 'submissions' ? dateRange : undefined}
                onDateChange={setDateRange}
            />
        )}

        {currentView === 'discover' && (
            <DiscoverPage 
                user={user} 
                campaigns={playlist}
                isLoading={isLoadingCampaigns}
                onViewArtist={handleViewArtist} 
                globalCampaign={activeCampaign}
                isPlaying={isPlaying}
                onPlay={handlePlayToggle}
                onSelect={handleCampaignSelect}
                onCreate={handleCreateOpen}
                onSkip={handleSkip}
            />
        )}
        {currentView === 'submissions' && <SubmissionsPage user={user} />}
        {currentView === 'wallet' && (
            <div className="flex items-center justify-center flex-1 text-slate-500">
                Wallet functionality coming soon.
            </div>
        )}
        {currentView === 'artist_profile' && selectedArtistId && (
            <ArtistProfile 
                artistId={selectedArtistId} 
                currentUser={user} 
                onBack={handleBackToDiscover}
                onPlay={handlePlayToggle}
                activeCampaignId={activeCampaign?.id}
                isPlaying={isPlaying}
            />
        )}
        {currentView === 'profile' && (
            <CreatorProfile 
                userId={user.id}
                currentUser={user}
                onLogout={onLogout}
                onBack={handleBackToDiscover}
            />
        )}
      </main>

      {/* Persistent Music Player */}
      {activeCampaign && (
          <PlayerBar 
            campaign={activeCampaign}
            isPlaying={isPlaying}
            onTogglePlay={() => setIsPlaying(!isPlaying)}
            onNext={handleNext}
            onPrevious={handlePrevious}
            hasMultiple={playlist.length > 1}
            actionButton={
                <button 
                    onClick={() => handleCreateOpen()}
                    className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-slate-500 rounded-full transition-all text-xs font-semibold text-white group"
                >
                    <span className="w-2 h-2 rounded-full bg-purple-500 group-hover:animate-pulse"></span>
                    Create Content
                </button>
            }
          />
      )}

      {/* Create Modal - Global */}
      {activeCampaign && (
        <SubmitVideoModal 
            isOpen={showSubmitModal}
            onClose={() => {
                setShowSubmitModal(false);
            }}
            onSubmit={handleSubmitVerification}
            campaignTitle={activeCampaign.title}
            audioUrl={activeCampaign.snippetAudioUrl || activeCampaign.audioUrl}
            snippetStart={activeCampaign.snippetAudioUrl ? 0 : activeCampaign.snippetStart}
            snippetEnd={activeCampaign.snippetAudioUrl ? getSnippetDuration(activeCampaign) : activeCampaign.snippetEnd}
        />
      )}

      {/* Mobile Bottom Navigation */}
      {currentView !== 'artist_profile' && (
          <div className="md:hidden fixed bottom-0 left-0 right-0 bg-[#050508]/95 backdrop-blur-lg border-t border-slate-800 flex justify-around items-center h-16 z-40 px-2">
            <button 
                onClick={() => setCurrentView('discover')} 
                className={`flex flex-col items-center gap-1 p-2 rounded-lg transition-colors ${currentView === 'discover' ? 'text-purple-400' : 'text-slate-500'}`}
            >
                {ICONS.discover}
                <span className="text-[10px] font-medium">Discover</span>
            </button>
            <button 
                onClick={() => setCurrentView('submissions')} 
                className={`flex flex-col items-center gap-1 p-2 rounded-lg transition-colors ${currentView === 'submissions' ? 'text-purple-400' : 'text-slate-500'}`}
            >
                {ICONS.submissions}
                <span className="text-[10px] font-medium">Submissions</span>
            </button>
            <button 
                onClick={() => setCurrentView('wallet')} 
                className={`flex flex-col items-center gap-1 p-2 rounded-lg transition-colors ${currentView === 'wallet' ? 'text-purple-400' : 'text-slate-500'}`}
            >
                {ICONS.wallet}
                <span className="text-[10px] font-medium">Wallet</span>
            </button>
            <button 
                onClick={() => setCurrentView('profile')} 
                className={`flex flex-col items-center gap-1 p-2 rounded-lg transition-colors ${currentView === 'profile' ? 'text-purple-400' : 'text-slate-500'}`}
            >
                {ICONS.user}
                <span className="text-[10px] font-medium">Profile</span>
            </button>
          </div>
      )}
    </div>
  );
};

export default CreatorDashboard;
