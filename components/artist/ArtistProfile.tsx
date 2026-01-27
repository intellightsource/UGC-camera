
import React, { useState, useEffect } from 'react';
import { User, Campaign, Submission, CampaignStatus, Platform } from '../../types';
import { ICONS } from '../../constants';
import { api } from '../../services/api';

interface ArtistProfileProps {
    artistId: string;
    currentUser: User;
    onBack?: () => void;
    onLaunchCampaign?: () => void;
    onAddFunds?: () => void;
    onLogout?: () => void;
    onPlay?: (campaign: Campaign) => void;
    activeCampaignId?: string;
    isPlaying?: boolean;
}

const ArtistProfile: React.FC<ArtistProfileProps> = ({ 
    artistId, 
    currentUser, 
    onBack,
    onLaunchCampaign,
    onAddFunds,
    onLogout,
    onPlay,
    activeCampaignId,
    isPlaying
}) => {
    const [artist, setArtist] = useState<User | null>(null);
    const [campaigns, setCampaigns] = useState<Campaign[]>([]);
    const [submissions, setSubmissions] = useState<Submission[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const isOwner = currentUser.id === artistId;

    useEffect(() => {
        const loadProfile = async () => {
            setIsLoading(true);
            try {
                // 1. Fetch Artist Details
                const artistUser = await api.auth.getCurrentUser(artistId);
                setArtist(artistUser);

                // 2. Fetch Campaigns
                const allCampaigns = await api.campaigns.list();
                const artistCampaigns = allCampaigns.filter(c => c.ownerId === artistId);
                setCampaigns(artistCampaigns);

                // 3. Fetch Submissions (for creator highlights)
                let artistSubmissions: Submission[] = [];
                if ((api.submissions as any).listByOwner) {
                     artistSubmissions = await (api.submissions as any).listByOwner(artistId);
                } else {
                     const allSubs = await (api.submissions as any).listAll();
                     const campaignIds = new Set(artistCampaigns.map(c => c.id));
                     artistSubmissions = allSubs.filter((s: any) => campaignIds.has(s.campaignId));
                }
                setSubmissions(artistSubmissions);

            } catch (e) {
                console.error("Failed to load profile", e);
            } finally {
                setIsLoading(false);
            }
        };
        loadProfile();
    }, [artistId]);

    if (isLoading) {
        return <div className="flex items-center justify-center min-h-screen text-slate-500">Loading Profile...</div>;
    }

    if (!artist) {
        return <div className="flex items-center justify-center min-h-screen text-slate-500">Music Owner not found</div>;
    }

    const uniqueCreatorIds = Array.from(new Set(submissions.map(s => s.userId))) as string[];
    const creatorsCount = uniqueCreatorIds.length;
    const uniqueCreators = uniqueCreatorIds.map(uid => ({
        id: uid,
        avatarUrl: `https://i.pravatar.cc/150?u=${uid}`,
        name: `User ${uid.slice(-4)}`
    }));

    return (
        <div className="min-h-screen bg-[#0D0D14] pb-20">
            {/* Navigation / Back Button */}
            {onBack && (
                <div className="sticky top-0 z-30 bg-[#0D0D14]/80 backdrop-blur-md px-6 py-4 border-b border-slate-800 flex items-center gap-4">
                    <button 
                        onClick={onBack}
                        className="p-2 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                    >
                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                    </button>
                    <span className="font-semibold text-white">{isOwner ? 'My Profile' : 'Music Owner Profile'}</span>
                </div>
            )}

            <div className="max-w-5xl mx-auto px-4 py-8 md:px-8">
                {/* 1. Header / Identity Block */}
                <div className="flex flex-col md:flex-row gap-8 items-start mb-12">
                    <img 
                        src={artist.avatarUrl || 'https://i.pravatar.cc/150'} 
                        alt={artist.name} 
                        className="w-32 h-32 md:w-40 md:h-40 rounded-full object-cover border-4 border-slate-800 shadow-xl"
                    />
                    <div className="flex-1 space-y-4">
                        <div>
                            <h1 className="text-4xl font-bold text-white mb-2">{artist.name}</h1>
                            <div className="flex flex-wrap gap-2 mb-3">
                                {artist.genres?.map((genre, i) => (
                                    <span key={i} className="px-3 py-1 bg-slate-800 rounded-full text-xs font-medium text-slate-300">
                                        {genre}
                                    </span>
                                ))}
                                {!artist.genres?.length && (
                                    <span className="px-3 py-1 bg-slate-800 rounded-full text-xs font-medium text-slate-300">Music Owner</span>
                                )}
                            </div>
                            <p className="text-slate-400 max-w-2xl leading-relaxed">
                                {artist.bio || "No bio available."}
                            </p>
                        </div>
                        
                        <div className="flex gap-3">
                             {artist.socials?.instagram && (
                                 <a href={`https://instagram.com/${artist.socials.instagram}`} target="_blank" rel="noreferrer" className="p-2 bg-slate-800 rounded-full text-slate-400 hover:text-pink-500 hover:bg-pink-500/10 transition-colors">
                                     {ICONS.instagram}
                                 </a>
                             )}
                             {artist.socials?.tiktok && (
                                 <a href={`https://tiktok.com/@${artist.socials.tiktok}`} target="_blank" rel="noreferrer" className="p-2 bg-slate-800 rounded-full text-slate-400 hover:text-cyan-400 hover:bg-cyan-400/10 transition-colors">
                                     {ICONS.tiktok}
                                 </a>
                             )}
                             {artist.socials?.youtube && (
                                 <a href={artist.socials.youtube} target="_blank" rel="noreferrer" className="p-2 bg-slate-800 rounded-full text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors">
                                     {ICONS.youtube}
                                 </a>
                             )}
                             {artist.socials?.spotify && (
                                 <a href="#" className="p-2 bg-slate-800 rounded-full text-slate-400 hover:text-green-500 hover:bg-green-500/10 transition-colors">
                                     {ICONS.spotify}
                                 </a>
                             )}
                        </div>

                        {/* Artist Actions */}
                        {isOwner && (
                            <div className="flex gap-4 pt-2">
                                <button onClick={onLaunchCampaign} className="px-4 py-2 bg-[#CE3BF9] hover:bg-[#b032d6] text-white font-semibold rounded-lg transition-opacity flex items-center gap-2 text-sm">
                                    {ICONS.musicNote} Launch Campaign
                                </button>
                                <button onClick={onAddFunds} className="px-4 py-2 bg-slate-800 text-slate-200 font-semibold rounded-lg hover:bg-slate-700 transition-colors flex items-center gap-2 text-sm">
                                    {ICONS.wallet} Add Funds
                                </button>
                                <button className="px-4 py-2 border border-slate-700 text-slate-400 font-semibold rounded-lg hover:text-white hover:border-slate-500 transition-colors text-sm">
                                    Edit Profile
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* 3. Creator Activity Highlights (Social Proof) */}
                <div className="mb-12">
                    <h3 className="text-lg font-bold text-white mb-4">Creator Activity</h3>
                    <div className="bg-[#111119] border border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row items-center gap-6">
                        <div className="flex -space-x-3 overflow-hidden">
                            {uniqueCreators.slice(0, 5).map((creator, i) => (
                                <img 
                                    key={i} 
                                    src={creator.avatarUrl} 
                                    alt={creator.name} 
                                    className="inline-block h-10 w-10 rounded-full ring-2 ring-[#111119] object-cover" 
                                />
                            ))}
                            {creatorsCount > 5 && (
                                <div className="h-10 w-10 rounded-full bg-slate-800 ring-2 ring-[#111119] flex items-center justify-center text-xs font-medium text-slate-400">
                                    +{creatorsCount - 5}
                                </div>
                            )}
                            {creatorsCount === 0 && <div className="text-slate-500 text-sm italic">Be the first to create!</div>}
                        </div>
                        <div className="text-slate-400 text-sm">
                            <span className="text-white font-bold">{creatorsCount > 0 ? `${creatorsCount} Creators` : 'Creators'}</span> have worked with this Artist recently.
                        </div>
                    </div>
                </div>

                {/* 2. Tracks List - Scrollable */}
                <div className="mb-12">
                    <h3 className="text-lg font-bold text-white mb-4">Tracks & Campaigns</h3>
                    <div className="grid gap-4 max-h-[800px] overflow-y-auto pr-2">
                        {campaigns.length > 0 ? campaigns.map(campaign => (
                            <div key={campaign.id} className="bg-[#111119] border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row gap-4 items-center group hover:border-purple-500/30 transition-colors">
                                {onPlay && (
                                     <button 
                                        onClick={() => onPlay(campaign)}
                                        className={`w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-full bg-slate-800 text-white hover:bg-slate-700 hover:scale-105 transition-all ${(activeCampaignId === campaign.id && isPlaying) ? 'text-purple-400' : ''}`}
                                    >
                                        {(activeCampaignId === campaign.id && isPlaying) ? ICONS.pause : ICONS.play}
                                    </button>
                                )}
                                <img src={campaign.artworkUrl} alt={campaign.title} className="w-16 h-16 rounded-lg object-cover" />
                                <div className="flex-1 text-center md:text-left">
                                    <h4 className="text-white font-bold text-lg">{campaign.title}</h4>
                                    <div className="flex flex-wrap gap-2 justify-center md:justify-start mt-1">
                                        {campaign.genre?.map((g, i) => (
                                            <span key={i} className="text-xs text-slate-400 bg-slate-800/50 px-2 py-0.5 rounded">{g}</span>
                                        ))}
                                        <span className={`text-xs px-2 py-0.5 rounded border ${campaign.status === CampaignStatus.Active ? 'border-green-500/20 text-green-400 bg-green-500/10' : 'border-slate-700 text-slate-500'}`}>
                                            {campaign.status}
                                        </span>
                                    </div>
                                </div>
                                
                                <div className="flex items-center gap-6">
                                    <div className="text-center">
                                        <div className="text-xl font-bold text-white">{submissions.filter(s => s.campaignId === campaign.id).length}</div>
                                        <div className="text-xs text-slate-500">Creations</div>
                                    </div>
                                    
                                    {!isOwner && (
                                        <button className="px-6 py-2 bg-[#CE3BF9] hover:bg-[#b032d6] text-white text-sm font-semibold rounded-lg transition-all transform group-hover:scale-105">
                                            Create Content <span className="ml-1 opacity-80 text-xs bg-black/20 px-1.5 rounded">$1.00</span>
                                        </button>
                                    )}
                                    {isOwner && (
                                        <button className="px-4 py-2 border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white text-sm font-medium rounded-lg transition-colors">
                                            Manage
                                        </button>
                                    )}
                                </div>
                            </div>
                        )) : (
                            <div className="text-center py-12 bg-[#111119] border border-slate-800 rounded-xl text-slate-500">
                                No tracks available.
                            </div>
                        )}
                    </div>
                </div>

                {/* 4. Recent Collaborators */}
                <div>
                    <h3 className="text-lg font-bold text-white mb-4">Recent Collaborators</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {uniqueCreators.slice(0, 8).map(creator => (
                            <div key={creator.id} className="bg-[#111119] border border-slate-800 p-4 rounded-xl flex items-center gap-3 hover:bg-slate-800/30 transition-colors cursor-pointer">
                                <img src={creator.avatarUrl} alt={creator.name} className="w-12 h-12 rounded-full" />
                                <div>
                                    <div className="text-white font-medium text-sm">{creator.name}</div>
                                    <div className="flex gap-1 text-slate-500 mt-1">
                                        {ICONS.tiktok}
                                        {ICONS.youtube}
                                    </div>
                                </div>
                            </div>
                        ))}
                        {creatorsCount === 0 && (
                            <div className="col-span-full text-slate-500 italic text-sm">No collaborators yet.</div>
                        )}
                    </div>
                </div>

                {/* Logout Section */}
                {isOwner && onLogout && (
                    <div className="mt-16 pt-8 border-t border-slate-800 flex justify-center md:justify-start">
                        <button 
                            onClick={onLogout}
                            className="flex items-center gap-2 px-6 py-3 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800/50 transition-colors"
                        >
                            {ICONS.logout}
                            <span>Logout</span>
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ArtistProfile;
