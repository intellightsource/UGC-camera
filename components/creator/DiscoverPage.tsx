
import React, { useState } from 'react';
import { ICONS } from '../../constants';
import { User, Campaign, Platform } from '../../types';
import { DateRange } from '../CalendarFilter';

interface DiscoverPageProps {
  user: User;
  campaigns: Campaign[];
  isLoading: boolean;
  dateRange?: DateRange; // Not used in render anymore, but kept for interface compatibility
  onDateRangeChange?: (range: DateRange) => void;
  onViewArtist?: (artistId: string) => void;
  // Global Player Props
  globalCampaign: Campaign | null;
  isPlaying: boolean;
  onPlay: (campaign: Campaign) => void;
  onSelect: (campaign: Campaign, shouldPlay: boolean) => void;
  onCreate: (campaign: Campaign) => void;
  onSkip: (campaignId: string) => void;
}

const PlatformIcons: React.FC<{ platforms: Platform[] }> = ({ platforms }) => (
  <div className="flex items-center gap-2">
    {platforms.includes('tiktok') && <span className="text-slate-400 hover:text-white cursor-pointer">{ICONS.tiktok}</span>}
    {platforms.includes('youtube') && <span className="text-slate-400 hover:text-white cursor-pointer">{ICONS.youtube}</span>}
    {platforms.includes('instagram') && <span className="text-slate-400 hover:text-white cursor-pointer">{ICONS.instagram}</span>}
  </div>
);

const DiscoverPage: React.FC<DiscoverPageProps> = ({ 
    campaigns,
    isLoading,
    onViewArtist, 
    globalCampaign,
    isPlaying,
    onPlay,
    onSelect,
    onCreate,
    onSkip
}) => {
  const [showToast, setShowToast] = useState(false);

  // Handle Skip Logic UI Feedback
  const handleSkipClick = () => {
      if (campaigns.length <= 1) {
          setShowToast(true);
          setTimeout(() => setShowToast(false), 3000);
          return;
      }
      if (activeDisplayCampaign) {
          onSkip(activeDisplayCampaign.id);
      }
  };

  if (isLoading) {
      return <div className="flex items-center justify-center h-full text-slate-500 pt-32">Loading campaigns...</div>;
  }
  
  // Prioritize global campaign if available and in the list, else show first in filtered list
  const activeDisplayCampaign = globalCampaign && campaigns.some(c => c.id === globalCampaign.id) 
        ? globalCampaign 
        : campaigns[0];
        
  const isGlobalPlaying = isPlaying && globalCampaign?.id === activeDisplayCampaign?.id;

  return (
    <div className="flex flex-col relative animate-in fade-in duration-500">
      {/* Toast Notification */}
      {showToast && (
          <div className="fixed top-24 left-1/2 transform -translate-x-1/2 bg-slate-800 text-white px-6 py-3 rounded-full shadow-xl border border-slate-700 z-50 animate-in fade-in slide-in-from-top-4">
              <span className="text-sm font-medium">No more campaigns available to skip.</span>
          </div>
      )}

      <div className="flex-1 p-4 md:p-6 space-y-6">
        {/* Empty State */}
        {campaigns.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-500">
                  <h2 className="text-xl font-bold text-white mb-2">No campaigns found</h2>
                  <p>Try adjusting your date filter.</p>
            </div>
        ) : (
            <>
                {/* Hero Section - Campaign Details */}
                {activeDisplayCampaign && (
                    <div className="bg-[#111119] border border-slate-800 rounded-2xl p-4 md:p-6 transition-all duration-300">
                        <div className="text-sm text-slate-400 mb-4">Campaign details</div>
                        <div className="flex flex-col md:flex-row gap-6">
                            <div className="w-full md:w-48 md:h-48 flex-shrink-0 rounded-lg overflow-hidden shadow-lg relative group aspect-square md:aspect-auto">
                                <img src={activeDisplayCampaign.artworkUrl} alt={activeDisplayCampaign.title} className="w-full h-full object-cover" />
                                <div 
                                    className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-pointer" 
                                    onClick={() => onPlay(activeDisplayCampaign)}
                                >
                                    <div className="bg-white/20 backdrop-blur-sm p-3 rounded-full text-white">
                                        {isGlobalPlaying ? ICONS.pause : ICONS.play}
                                    </div>
                                </div>
                            </div>
                            
                            <div className="flex-1 flex flex-col">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <div className="flex items-center gap-3 mb-1">
                                            <h2 className="text-2xl md:text-3xl font-bold text-white">{activeDisplayCampaign.title}</h2>
                                            <button 
                                                onClick={() => onPlay(activeDisplayCampaign)} 
                                                className="p-2 rounded-full bg-slate-800 text-white hover:bg-slate-700 transition-colors hidden md:block"
                                            >
                                                {isGlobalPlaying ? ICONS.pause : ICONS.play}
                                            </button>
                                        </div>
                                        <div 
                                            className="text-purple-400 font-medium mb-1 cursor-pointer hover:underline"
                                            onClick={() => onViewArtist && onViewArtist(activeDisplayCampaign.ownerId)}
                                        >
                                            Artist: {activeDisplayCampaign.artist}
                                        </div>
                                        <div className="text-slate-400 text-sm mb-4">
                                            {activeDisplayCampaign.genre?.join(' • ') || 'Pop • Rock'}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button className="p-2 text-slate-400 hover:text-pink-500 transition-colors">{ICONS.heart}</button>
                                        <button className="p-2 text-slate-400 hover:text-white transition-colors">{ICONS.ellipsis}</button>
                                    </div>
                                </div>

                                {/* External Links for Hero */}
                                {(activeDisplayCampaign.spotifyUrl || activeDisplayCampaign.soundcloudUrl) && (
                                    <div className="flex gap-2 mb-4">
                                        {activeDisplayCampaign.spotifyUrl && (
                                            <a 
                                                href={activeDisplayCampaign.spotifyUrl} 
                                                target="_blank" 
                                                rel="noopener noreferrer" 
                                                className="p-2 bg-slate-800 hover:bg-[#1DB954]/20 rounded-full text-slate-400 hover:text-[#1DB954] transition-colors"
                                                title="Listen on Spotify"
                                            >
                                                {ICONS.spotify}
                                            </a>
                                        )}
                                        {activeDisplayCampaign.soundcloudUrl && (
                                            <a 
                                                href={activeDisplayCampaign.soundcloudUrl} 
                                                target="_blank" 
                                                rel="noopener noreferrer" 
                                                className="p-2 bg-slate-800 hover:bg-[#FF5500]/20 rounded-full text-slate-400 hover:text-[#FF5500] transition-colors"
                                                title="Listen on SoundCloud"
                                            >
                                                {ICONS.soundcloud}
                                            </a>
                                        )}
                                    </div>
                                )}

                                <div className="flex flex-wrap gap-2 mb-6">
                                    {activeDisplayCampaign.vibe?.map((v, i) => (
                                        <span key={i} className="px-3 py-1 rounded-full bg-[#191924] border border-slate-700 text-xs text-slate-300">{v}</span>
                                    ))}
                                    <span className="px-3 py-1 rounded-full bg-yellow-500/10 border border-yellow-500/20 text-xs text-yellow-400 font-medium">
                                        {activeDisplayCampaign.subsLeft} Subs Left
                                    </span>
                                </div>

                                <div className="mt-auto flex gap-3">
                                    <button 
                                        onClick={() => onCreate(activeDisplayCampaign)}
                                        disabled={activeDisplayCampaign.subsLeft === 0}
                                        className="flex-1 md:flex-none px-6 py-2.5 bg-[#CE3BF9] hover:bg-[#b032d6] text-white font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-center"
                                    >
                                        {activeDisplayCampaign.subsLeft > 0 ? 'Create Content' : 'Campaign Full'}
                                    </button>
                                    <button 
                                        onClick={handleSkipClick}
                                        className="flex-1 md:flex-none px-6 py-2.5 bg-transparent border border-slate-700 hover:border-slate-500 text-slate-300 font-semibold rounded-lg transition-colors text-center active:scale-95 transform"
                                    >
                                        Skip
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Filter Bar */}
                <div className="flex items-center gap-3 overflow-x-auto pb-2 scrollbar-hide">
                     <button className="px-4 py-1.5 bg-[#191924] border border-slate-700 rounded-full text-sm text-slate-300 hover:bg-slate-800 flex items-center gap-2 whitespace-nowrap">
                        Subs left {ICONS.chevronDown}
                     </button>
                     <button className="px-4 py-1.5 bg-[#191924] border border-slate-700 rounded-full text-sm text-slate-300 hover:bg-slate-800 flex items-center gap-2 whitespace-nowrap">
                        Genre {ICONS.chevronDown}
                     </button>
                     <button className="px-4 py-1.5 bg-[#191924] border border-slate-700 rounded-full text-sm text-slate-300 hover:bg-slate-800 flex items-center gap-2 whitespace-nowrap">
                        Platforms {ICONS.chevronDown}
                     </button>
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block bg-[#111119] border border-slate-800 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-sm text-slate-400">
                        <thead className="bg-[#191924] text-xs uppercase font-medium border-b border-slate-800">
                            <tr>
                                <th className="p-4 w-12"></th>
                                <th className="p-4">Campaign track</th>
                                <th className="p-4">Artist</th>
                                <th className="p-4">Subs left <span className="text-slate-600">↓</span></th>
                                <th className="p-4 hidden md:table-cell">Genre</th>
                                <th className="p-4 hidden lg:table-cell">Style</th>
                                <th className="p-4">Link</th>
                                <th className="p-4">Platforms</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {campaigns.map(campaign => {
                                const isCurrent = globalCampaign?.id === campaign.id;
                                const isRowPlaying = isCurrent && isPlaying;
                                
                                return (
                                    <tr 
                                        key={campaign.id} 
                                        className={`hover:bg-slate-800/40 transition-colors group cursor-pointer ${isCurrent ? 'bg-slate-800/20' : ''}`}
                                        onClick={() => onSelect(campaign, true)}
                                    >
                                        <td className="p-4">
                                            <button className={`text-white transition-opacity ${isRowPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                                                {isRowPlaying ? ICONS.pause : ICONS.play}
                                            </button>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex items-center gap-3">
                                                <img src={campaign.artworkUrl} alt="" className="w-10 h-10 rounded object-cover bg-slate-700" />
                                                <span className={`font-medium ${isCurrent ? 'text-purple-400' : 'text-white'}`}>{campaign.title}</span>
                                            </div>
                                        </td>
                                        <td 
                                            className="p-4 hover:text-white hover:underline z-10 relative" 
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onViewArtist && onViewArtist(campaign.ownerId);
                                            }}
                                        >
                                            {campaign.artist}
                                        </td>
                                        <td className="p-4">
                                            <span className="bg-slate-800 text-slate-200 font-bold px-2 py-0.5 rounded text-xs">
                                                {campaign.subsLeft}
                                            </span>
                                        </td>
                                        <td className="p-4 hidden md:table-cell truncate max-w-[150px]">
                                            {campaign.genre?.join(', ') || 'Pop, Rock'}
                                        </td>
                                        <td className="p-4 hidden lg:table-cell truncate max-w-[150px]">
                                            {campaign.vibe?.join(', ') || 'Lifestyle'}
                                        </td>
                                        <td className="p-4">
                                            <div className="flex items-center gap-2">
                                                {campaign.spotifyUrl ? (
                                                     <a href={campaign.spotifyUrl} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} className="text-slate-400 hover:text-[#1DB954] transition-colors">{ICONS.spotify}</a>
                                                ) : null}
                                                {campaign.soundcloudUrl ? (
                                                     <a href={campaign.soundcloudUrl} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} className="text-slate-400 hover:text-[#FF5500] transition-colors">{ICONS.soundcloud}</a>
                                                ) : null}
                                                {!campaign.spotifyUrl && !campaign.soundcloudUrl && (
                                                    <span className="text-slate-600">-</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <PlatformIcons platforms={campaign.platforms} />
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {/* Mobile Card List View */}
                <div className="md:hidden flex flex-col gap-3">
                    {campaigns.map(campaign => {
                        const isCurrent = globalCampaign?.id === campaign.id;
                        const isRowPlaying = isCurrent && isPlaying;

                        return (
                            <div 
                                key={campaign.id}
                                className={`bg-[#111119] border ${isCurrent ? 'border-purple-500/50' : 'border-slate-800'} rounded-xl p-3 flex items-center gap-4 active:bg-slate-800/50 transition-colors`}
                                onClick={() => onSelect(campaign, true)}
                            >
                                <div className="relative w-16 h-16 flex-shrink-0">
                                    <img src={campaign.artworkUrl} alt="" className="w-full h-full rounded-lg object-cover bg-slate-700" />
                                    {isRowPlaying && (
                                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center rounded-lg">
                                            <div className="w-2 h-2 bg-purple-400 rounded-full animate-ping"></div>
                                        </div>
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h4 className={`font-semibold truncate ${isCurrent ? 'text-purple-400' : 'text-white'}`}>{campaign.title}</h4>
                                    <p 
                                        className="text-xs text-slate-400 truncate active:text-white"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onViewArtist && onViewArtist(campaign.ownerId);
                                        }}
                                    >
                                        {campaign.artist}
                                    </p>
                                    <div className="flex items-center gap-2 mt-1.5">
                                        <span className="bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded text-[10px] font-medium">
                                            {campaign.subsLeft} Left
                                        </span>
                                        <span className="text-[10px] text-slate-500">|</span>
                                        <div className="scale-75 origin-left">
                                            <PlatformIcons platforms={campaign.platforms} />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </>
        )}
      </div>
    </div>
  );
};

export default DiscoverPage;
