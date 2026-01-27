
import React, { useState, useEffect } from 'react';
import { User, Submission, CampaignStatus, Platform } from '../../types';
import { ICONS } from '../../constants';
import { api } from '../../services/api';
import { initiateSocialAuth } from '../../services/social';

interface CreatorProfileProps {
    userId: string;
    currentUser: User;
    onBack?: () => void;
    onLogout?: () => void;
}

const CreatorProfile: React.FC<CreatorProfileProps> = ({ 
    userId, 
    currentUser, 
    onBack, 
    onLogout
}) => {
    const [profileUser, setProfileUser] = useState<User | null>(null);
    const [submissions, setSubmissions] = useState<Submission[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isEditing, setIsEditing] = useState(false);
    
    // Editable State
    const [editName, setEditName] = useState('');
    const [editBio, setEditBio] = useState('');
    const [showEarnings, setShowEarnings] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [connectingPlatform, setConnectingPlatform] = useState<Platform | null>(null);

    const isSelf = currentUser.id === userId;

    useEffect(() => {
        const loadProfile = async () => {
            setIsLoading(true);
            try {
                // 1. Fetch User Data
                let user = await api.auth.getCurrentUser(userId);
                if (!user) {
                    console.error("User not found");
                    return;
                }
                setProfileUser(user);
                
                // Init edit state
                setEditName(user.name);
                setEditBio(user.bio || '');
                setShowEarnings(user.showEarnings ?? true);

                // 2. Fetch Submissions (History)
                const userSubs = await api.submissions.list(userId);
                setSubmissions(userSubs);
            } catch (e) {
                console.error("Failed to load profile", e);
            } finally {
                setIsLoading(false);
            }
        };
        loadProfile();
    }, [userId]);

    const handleSaveProfile = async () => {
        if (!profileUser) return;
        setIsSaving(true);
        try {
            const updatedUser = await api.auth.updateProfile(profileUser.id, {
                name: editName,
                bio: editBio,
                showEarnings: showEarnings
            });
            setProfileUser(updatedUser);
            setIsEditing(false);
        } catch (e) {
            console.error("Failed to save profile", e);
            alert("Failed to save changes.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleConnectAccount = async (platform: Platform) => {
        if (!profileUser) return;
        setConnectingPlatform(platform);
        
        // 1. Attempt Real Auth Flow
        const isRealAuthConfigured = initiateSocialAuth(platform);

        if (isRealAuthConfigured) {
            // If initiateSocialAuth returns true, it means we are redirecting 
            // to the provider or have valid keys. 
            // For this hybrid demo, we will *also* run the simulation so the UI updates
            // if the user doesn't actually leave the page (since I commented out the redirect in social.ts).
            // In a real app, the code below would happen on the callback page.
        }

        // 2. Simulation Fallback (runs if keys are placeholders OR to demo the UI state)
        setTimeout(async () => {
            try {
                const newConnection = {
                    id: `${platform}_${Date.now()}`,
                    username: `@${profileUser.name.replace(/\s/g, '').toLowerCase()}_${platform}`,
                    platform: platform,
                    connectedAt: new Date().toISOString()
                };

                const updatedAccounts = { 
                    ...profileUser.connectedAccounts,
                    [platform]: newConnection
                };

                const updatedUser = await api.auth.updateProfile(profileUser.id, {
                    connectedAccounts: updatedAccounts
                });
                
                setProfileUser(updatedUser);
            } catch (e) {
                console.error("Connection failed", e);
                alert(`Failed to connect ${platform}`);
            } finally {
                setConnectingPlatform(null);
            }
        }, 1500);
    };

    const handleDisconnectAccount = async (platform: Platform) => {
        if (!profileUser || !profileUser.connectedAccounts) return;
        
        if (!confirm(`Are you sure you want to disconnect ${platform}?`)) return;

        try {
            const updatedAccounts = { ...profileUser.connectedAccounts };
            delete updatedAccounts[platform];

            const updatedUser = await api.auth.updateProfile(profileUser.id, {
                connectedAccounts: updatedAccounts
            });
            setProfileUser(updatedUser);
        } catch (e) {
            console.error("Disconnection failed", e);
        }
    };

    if (isLoading) {
        return <div className="flex items-center justify-center min-h-screen text-slate-500">Loading Profile...</div>;
    }

    if (!profileUser) {
        return <div className="flex items-center justify-center min-h-screen text-slate-500">User not found</div>;
    }

    // Stats Calculations
    const totalSubmissions = submissions.length;
    const approvedSubs = submissions.filter(s => s.status === 'Approved');
    const totalEarnings = approvedSubs.reduce((sum, s) => sum + s.amount, 0);
    const approvalRate = submissions.length > 0 ? (approvedSubs.length / submissions.length) * 100 : 0;
    const trustedByCount = new Set(approvedSubs.map(s => s.ownerId).filter(Boolean)).size;

    // Formatting Helpers
    const formatJoinDate = (dateStr?: string) => {
        if (!dateStr) return 'Unknown';
        const date = new Date(dateStr);
        const diffTime = Math.abs(Date.now() - date.getTime());
        const diffMonths = Math.floor(diffTime / (1000 * 60 * 60 * 24 * 30)); 
        
        if (diffMonths < 1) return 'Joined recently';
        if (diffMonths < 12) return `Member since ${diffMonths} months`;
        return `Member since ${Math.floor(diffMonths / 12)} years`;
    };

    const getApprovalLabel = (rate: number) => {
        if (rate >= 80) return <span className="text-green-400">High</span>;
        if (rate >= 50) return <span className="text-yellow-400">Medium</span>;
        return <span className="text-red-400">Low</span>;
    };

    const canViewEarnings = isSelf || (profileUser.showEarnings ?? true);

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
                    <span className="font-semibold text-white">{isSelf ? 'My Profile' : 'Creator Profile'}</span>
                </div>
            )}

            <div className="max-w-4xl mx-auto px-4 py-8 md:px-8">
                
                {/* 1. Header & Identity */}
                <div className="flex flex-col md:flex-row gap-8 items-start mb-10">
                    <img 
                        src={profileUser.avatarUrl || 'https://i.pravatar.cc/150'} 
                        alt={profileUser.name} 
                        className="w-32 h-32 md:w-40 md:h-40 rounded-full object-cover border-4 border-slate-800 shadow-xl"
                    />
                    <div className="flex-1 w-full">
                        <div className="flex justify-between items-start">
                            <div className="w-full">
                                {isEditing ? (
                                    <div className="mb-4 space-y-3">
                                        <div>
                                            <label className="text-xs text-slate-500 uppercase font-bold">Display Name</label>
                                            <input 
                                                type="text" 
                                                value={editName}
                                                onChange={(e) => setEditName(e.target.value)}
                                                className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-white mt-1 focus:border-purple-500 outline-none"
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">{profileUser.name}</h1>
                                        <div className="inline-block px-3 py-1 bg-gradient-to-r from-purple-500/20 to-pink-500/20 border border-purple-500/30 rounded-full text-xs font-medium text-purple-300 mb-4">
                                            Content Creator
                                        </div>
                                    </>
                                )}
                                
                                {isEditing ? (
                                    <div>
                                        <label className="text-xs text-slate-500 uppercase font-bold">Bio</label>
                                        <textarea 
                                            value={editBio}
                                            onChange={(e) => setEditBio(e.target.value)}
                                            className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-white mt-1 focus:border-purple-500 outline-none min-h-[80px]"
                                            placeholder="Tell us about yourself..."
                                        />
                                    </div>
                                ) : (
                                    <p className="text-slate-400 leading-relaxed mb-4 max-w-2xl">
                                        {profileUser.bio || "No bio yet."}
                                    </p>
                                )}
                                
                                <p className="text-slate-500 text-sm flex items-center gap-2">
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                    {formatJoinDate(profileUser.joinedAt)}
                                </p>
                            </div>

                            {/* Edit Controls (Desktop right aligned) */}
                            {isSelf && !isEditing && (
                                <button 
                                    onClick={() => setIsEditing(true)}
                                    className="hidden md:flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors text-sm font-medium"
                                >
                                    {ICONS.edit} Edit Profile
                                </button>
                            )}
                        </div>

                        {/* Edit Controls (Mobile below) */}
                        {isSelf && !isEditing && (
                            <button 
                                onClick={() => setIsEditing(true)}
                                className="md:hidden w-full mt-6 flex items-center justify-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors text-sm font-medium"
                            >
                                {ICONS.edit} Edit Profile
                            </button>
                        )}

                        {/* Save Actions */}
                        {isEditing && (
                            <div className="mt-6 flex flex-col md:flex-row items-center gap-4 bg-slate-800/50 p-4 rounded-xl border border-slate-700">
                                <div className="flex items-center gap-3 w-full md:w-auto">
                                    <div 
                                        onClick={() => setShowEarnings(!showEarnings)}
                                        className={`relative w-12 h-6 rounded-full cursor-pointer transition-colors ${showEarnings ? 'bg-green-500' : 'bg-slate-600'}`}
                                    >
                                        <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${showEarnings ? 'left-7' : 'left-1'}`}></div>
                                    </div>
                                    <span className="text-sm text-slate-300">Show earnings publicly</span>
                                </div>
                                <div className="flex gap-3 w-full md:w-auto md:ml-auto">
                                    <button 
                                        onClick={() => setIsEditing(false)}
                                        className="flex-1 md:flex-none px-4 py-2 rounded-lg text-slate-400 hover:text-white transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button 
                                        onClick={handleSaveProfile}
                                        disabled={isSaving}
                                        className="flex-1 md:flex-none px-6 py-2 bg-[#CE3BF9] hover:bg-[#b032d6] text-white font-bold rounded-lg transition-colors flex items-center justify-center gap-2"
                                    >
                                        {isSaving ? 'Saving...' : <>{ICONS.save} Save Profile</>}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* 2. Connected Accounts */}
                {isSelf && (
                    <div className="mb-12">
                        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                            Social Connections 
                            <span className="text-[10px] bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded-full font-normal">Connect to Auto-Post</span>
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* YouTube */}
                            <div className={`bg-[#111119] border ${profileUser.connectedAccounts?.youtube ? 'border-red-900/50 bg-red-900/5' : 'border-slate-800'} p-5 rounded-2xl flex items-center justify-between`}>
                                <div className="flex items-center gap-3">
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${profileUser.connectedAccounts?.youtube ? 'bg-red-600 text-white' : 'bg-slate-800 text-slate-500'}`}>
                                        {ICONS.youtube}
                                    </div>
                                    <div>
                                        <div className="font-bold text-white">YouTube</div>
                                        {profileUser.connectedAccounts?.youtube ? (
                                            <div className="text-xs text-green-400 flex items-center gap-1">
                                                <span className="w-1.5 h-1.5 rounded-full bg-green-400"></span>
                                                Connected as {profileUser.connectedAccounts.youtube.username}
                                            </div>
                                        ) : (
                                            <div className="text-xs text-slate-500">Not connected</div>
                                        )}
                                    </div>
                                </div>
                                {profileUser.connectedAccounts?.youtube ? (
                                    <button 
                                        onClick={() => handleDisconnectAccount('youtube')}
                                        className="px-3 py-1.5 border border-slate-700 hover:border-red-500 text-slate-400 hover:text-red-400 rounded-lg text-xs font-semibold transition-colors"
                                    >
                                        Disconnect
                                    </button>
                                ) : (
                                    <button 
                                        onClick={() => handleConnectAccount('youtube')}
                                        disabled={!!connectingPlatform}
                                        className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-bold transition-colors disabled:opacity-50"
                                    >
                                        {connectingPlatform === 'youtube' ? 'Connecting...' : 'Connect'}
                                    </button>
                                )}
                            </div>

                            {/* TikTok */}
                            <div className={`bg-[#111119] border ${profileUser.connectedAccounts?.tiktok ? 'border-cyan-900/50 bg-cyan-900/5' : 'border-slate-800'} p-5 rounded-2xl flex items-center justify-between`}>
                                <div className="flex items-center gap-3">
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${profileUser.connectedAccounts?.tiktok ? 'bg-black border border-slate-700 text-white' : 'bg-slate-800 text-slate-500'}`}>
                                        {ICONS.tiktok}
                                    </div>
                                    <div>
                                        <div className="font-bold text-white">TikTok</div>
                                        {profileUser.connectedAccounts?.tiktok ? (
                                            <div className="text-xs text-green-400 flex items-center gap-1">
                                                <span className="w-1.5 h-1.5 rounded-full bg-green-400"></span>
                                                Connected as {profileUser.connectedAccounts.tiktok.username}
                                            </div>
                                        ) : (
                                            <div className="text-xs text-slate-500">Not connected</div>
                                        )}
                                    </div>
                                </div>
                                {profileUser.connectedAccounts?.tiktok ? (
                                    <button 
                                        onClick={() => handleDisconnectAccount('tiktok')}
                                        className="px-3 py-1.5 border border-slate-700 hover:border-red-500 text-slate-400 hover:text-red-400 rounded-lg text-xs font-semibold transition-colors"
                                    >
                                        Disconnect
                                    </button>
                                ) : (
                                    <button 
                                        onClick={() => handleConnectAccount('tiktok')}
                                        disabled={!!connectingPlatform}
                                        className="px-4 py-2 bg-slate-100 hover:bg-white text-black rounded-lg text-xs font-bold transition-colors disabled:opacity-50"
                                    >
                                        {connectingPlatform === 'tiktok' ? 'Connecting...' : 'Connect'}
                                    </button>
                                )}
                            </div>

                            {/* Instagram */}
                            <div className={`bg-[#111119] border ${profileUser.connectedAccounts?.instagram ? 'border-pink-500/50 bg-pink-500/5' : 'border-slate-800'} p-5 rounded-2xl flex items-center justify-between`}>
                                <div className="flex items-center gap-3">
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${profileUser.connectedAccounts?.instagram ? 'bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-500 text-white' : 'bg-slate-800 text-slate-500'}`}>
                                        {ICONS.instagram}
                                    </div>
                                    <div>
                                        <div className="font-bold text-white">Instagram</div>
                                        {profileUser.connectedAccounts?.instagram ? (
                                            <div className="text-xs text-green-400 flex items-center gap-1">
                                                <span className="w-1.5 h-1.5 rounded-full bg-green-400"></span>
                                                Connected as {profileUser.connectedAccounts.instagram.username}
                                            </div>
                                        ) : (
                                            <div className="text-xs text-slate-500">Not connected</div>
                                        )}
                                    </div>
                                </div>
                                {profileUser.connectedAccounts?.instagram ? (
                                    <button 
                                        onClick={() => handleDisconnectAccount('instagram')}
                                        className="px-3 py-1.5 border border-slate-700 hover:border-pink-500 text-slate-400 hover:text-pink-400 rounded-lg text-xs font-semibold transition-colors"
                                    >
                                        Disconnect
                                    </button>
                                ) : (
                                    <button 
                                        onClick={() => handleConnectAccount('instagram')}
                                        disabled={!!connectingPlatform}
                                        className="px-4 py-2 bg-gradient-to-r from-yellow-500 via-red-500 to-purple-600 hover:opacity-90 text-white rounded-lg text-xs font-bold transition-opacity disabled:opacity-50"
                                    >
                                        {connectingPlatform === 'instagram' ? 'Connecting...' : 'Connect'}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* 3. Metrics Section */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-12">
                    {/* Submissions */}
                    <div className="bg-[#111119] border border-slate-800 p-5 rounded-2xl flex flex-col items-center text-center">
                        <div className="w-10 h-10 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center mb-2">
                            {ICONS.videoCamera}
                        </div>
                        <div className="text-2xl font-bold text-white">{totalSubmissions}</div>
                        <div className="text-xs text-slate-500">Submissions</div>
                    </div>

                    {/* Approval Rate */}
                    <div className="bg-[#111119] border border-slate-800 p-5 rounded-2xl flex flex-col items-center text-center">
                        <div className="w-10 h-10 rounded-full bg-green-500/10 text-green-400 flex items-center justify-center mb-2">
                            {ICONS.check}
                        </div>
                        <div className="text-2xl font-bold text-white">
                            {isSelf ? `${Math.round(approvalRate)}%` : getApprovalLabel(approvalRate)}
                        </div>
                        <div className="text-xs text-slate-500">Approval Rate</div>
                    </div>

                    {/* Trusted By */}
                    <div className="bg-[#111119] border border-slate-800 p-5 rounded-2xl flex flex-col items-center text-center">
                        <div className="w-10 h-10 rounded-full bg-pink-500/10 text-pink-400 flex items-center justify-center mb-2">
                            {ICONS.heart}
                        </div>
                        <div className="text-2xl font-bold text-white">{trustedByCount}</div>
                        <div className="text-xs text-slate-500">Artists Trusted</div>
                    </div>

                    {/* Earnings */}
                    {canViewEarnings && (
                        <div className="bg-[#111119] border border-slate-800 p-5 rounded-2xl flex flex-col items-center text-center relative group">
                            {!isSelf && (
                                <div className="absolute top-2 right-2 text-slate-600">{ICONS.eye}</div>
                            )}
                            <div className="w-10 h-10 rounded-full bg-yellow-500/10 text-yellow-400 flex items-center justify-center mb-2">
                                {ICONS.wallet}
                            </div>
                            <div className="text-2xl font-bold text-white">${totalEarnings.toFixed(2)}</div>
                            <div className="text-xs text-slate-500">Total Earnings</div>
                        </div>
                    )}
                </div>

                {/* 4. Campaign Activity List - Scrollable */}
                <div className="mb-12">
                    <h3 className="text-lg font-bold text-white mb-4">Campaign Activity</h3>
                    <div className="flex flex-col gap-3 max-h-[800px] overflow-y-auto pr-2">
                        {submissions.length > 0 ? (
                            submissions.map(sub => (
                                <div key={sub.id} className="bg-[#111119] border border-slate-800 rounded-xl p-3 flex items-center gap-4 hover:border-slate-700 transition-colors">
                                    <img 
                                        src={sub.campaignSnapshot.artworkUrl} 
                                        alt={sub.campaignSnapshot.title} 
                                        className="w-16 h-16 rounded-lg object-cover bg-slate-800"
                                    />
                                    <div className="flex-1 min-w-0">
                                        <h4 className="text-white font-bold truncate">{sub.campaignSnapshot.title}</h4>
                                        <p className="text-slate-400 text-xs truncate mb-2">{sub.campaignSnapshot.artist}</p>
                                        <div className="flex items-center gap-2">
                                            <span className={`text-[10px] px-2 py-0.5 rounded border ${
                                                sub.status === 'Approved' ? 'bg-green-500/10 text-green-400 border-green-500/20' :
                                                sub.status === 'Rejected' ? 'bg-red-500/10 text-red-400 border-red-500/20' :
                                                'bg-yellow-500/10 text-yellow-400 border-yellow-500/20'
                                            }`}>
                                                {sub.status}
                                            </span>
                                            <span className="text-[10px] text-slate-600">
                                                {new Date(sub.submittedAt).toLocaleDateString()}
                                            </span>
                                        </div>
                                    </div>
                                    <button className="hidden md:block px-4 py-2 border border-slate-700 text-slate-400 hover:text-white hover:border-slate-500 rounded-lg text-xs font-semibold transition-colors">
                                        See Details
                                    </button>
                                </div>
                            ))
                        ) : (
                            <div className="text-center py-12 bg-[#111119] border border-slate-800 rounded-xl">
                                <p className="text-slate-500">No activity yet. Start creating!</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Logout Section */}
                {isSelf && onLogout && (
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

export default CreatorProfile;
