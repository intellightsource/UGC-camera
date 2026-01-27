
import React, { useState, useEffect } from 'react';
import { ICONS } from '../../constants';

const FLOCKLOOP_SOCIAL_CONFIG_KEY = 'FLOCKLOOP_SOCIAL_CONFIG';

interface SocialConfig {
    youtubeClientId: string;
    tiktokClientKey: string;
    instagramClientId: string;
}

const AdminSettings: React.FC = () => {
    const [config, setConfig] = useState<SocialConfig>({
        youtubeClientId: '',
        tiktokClientKey: '',
        instagramClientId: ''
    });
    const [isSaved, setIsSaved] = useState(false);
    const [activeTab, setActiveTab] = useState<'youtube' | 'tiktok' | 'instagram'>('youtube');

    useEffect(() => {
        const stored = localStorage.getItem(FLOCKLOOP_SOCIAL_CONFIG_KEY);
        if (stored) {
            try {
                const parsed = JSON.parse(stored);
                setConfig(parsed);
            } catch (e) {
                console.error("Failed to parse social config", e);
            }
        }
    }, []);

    const handleChange = (field: keyof SocialConfig, value: string) => {
        setConfig(prev => ({ ...prev, [field]: value }));
        setIsSaved(false);
    };

    const handleSave = () => {
        localStorage.setItem(FLOCKLOOP_SOCIAL_CONFIG_KEY, JSON.stringify(config));
        setIsSaved(true);
        setTimeout(() => setIsSaved(false), 3000);
    };

    return (
        <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500">
            
            <div className="bg-[#111119] border border-slate-800 rounded-xl p-6">
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h2 className="text-xl font-bold text-white">Platform API Configuration</h2>
                        <p className="text-slate-400 text-sm mt-1">
                            Configure your application keys to enable real Social Media integration.
                        </p>
                    </div>
                    <button 
                        onClick={handleSave}
                        className="px-6 py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-lg transition-colors flex items-center gap-2 shadow-lg shadow-purple-900/20"
                    >
                        {isSaved ? (
                            <>{ICONS.check} Saved</>
                        ) : (
                            'Save Changes'
                        )}
                    </button>
                </div>

                <div className="flex gap-4 border-b border-slate-800 mb-6">
                    <button 
                        onClick={() => setActiveTab('youtube')}
                        className={`pb-3 px-2 text-sm font-medium transition-colors relative ${activeTab === 'youtube' ? 'text-white' : 'text-slate-500 hover:text-slate-300'}`}
                    >
                        <div className="flex items-center gap-2">
                            {ICONS.youtube} YouTube
                        </div>
                        {activeTab === 'youtube' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-red-600"></div>}
                    </button>
                    <button 
                        onClick={() => setActiveTab('tiktok')}
                        className={`pb-3 px-2 text-sm font-medium transition-colors relative ${activeTab === 'tiktok' ? 'text-white' : 'text-slate-500 hover:text-slate-300'}`}
                    >
                        <div className="flex items-center gap-2">
                            {ICONS.tiktok} TikTok
                        </div>
                        {activeTab === 'tiktok' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-cyan-400"></div>}
                    </button>
                    <button 
                        onClick={() => setActiveTab('instagram')}
                        className={`pb-3 px-2 text-sm font-medium transition-colors relative ${activeTab === 'instagram' ? 'text-white' : 'text-slate-500 hover:text-slate-300'}`}
                    >
                        <div className="flex items-center gap-2">
                            {ICONS.instagram} Instagram
                        </div>
                        {activeTab === 'instagram' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-pink-500"></div>}
                    </button>
                </div>

                <div className="flex flex-col lg:flex-row gap-8">
                    <div className="flex-1 space-y-6">
                        {activeTab === 'youtube' && (
                            <div className="animate-in fade-in slide-in-from-left-4 duration-300">
                                <label className="block text-sm font-medium text-slate-300 mb-2">Google Client ID</label>
                                <input 
                                    type="text" 
                                    value={config.youtubeClientId}
                                    onChange={(e) => handleChange('youtubeClientId', e.target.value)}
                                    placeholder="e.g., 123456789-abcde.apps.googleusercontent.com"
                                    className="w-full bg-[#0D0D14] border border-slate-700 rounded-lg px-4 py-3 text-white focus:border-red-500 focus:outline-none transition-colors font-mono text-sm"
                                />
                                <div className="mt-4 bg-slate-800/50 rounded-lg p-4 text-sm text-slate-400 space-y-2 border border-slate-800">
                                    <p className="font-semibold text-white mb-2">How to get this:</p>
                                    <ol className="list-decimal list-inside space-y-1 ml-1">
                                        <li>Go to <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">Google Cloud Console</a>.</li>
                                        <li>Create a new project or select an existing one.</li>
                                        <li>Enable <strong>YouTube Data API v3</strong> in the Library.</li>
                                        <li>Go to <strong>Credentials</strong> → <strong>Create Credentials</strong> → <strong>OAuth Client ID</strong>.</li>
                                        <li>Application Type: <strong>Web application</strong>.</li>
                                        <li>Add Authorized Javascript Origin: <code>{window.location.origin}</code></li>
                                        <li>Add Authorized Redirect URI: <code>{window.location.origin}</code></li>
                                        <li>Copy the <strong>Client ID</strong> and paste it above.</li>
                                    </ol>
                                </div>
                            </div>
                        )}

                        {activeTab === 'tiktok' && (
                            <div className="animate-in fade-in slide-in-from-left-4 duration-300">
                                <label className="block text-sm font-medium text-slate-300 mb-2">TikTok Client Key</label>
                                <input 
                                    type="text" 
                                    value={config.tiktokClientKey}
                                    onChange={(e) => handleChange('tiktokClientKey', e.target.value)}
                                    placeholder="e.g., aw34567890abcdef"
                                    className="w-full bg-[#0D0D14] border border-slate-700 rounded-lg px-4 py-3 text-white focus:border-cyan-500 focus:outline-none transition-colors font-mono text-sm"
                                />
                                <div className="mt-4 bg-slate-800/50 rounded-lg p-4 text-sm text-slate-400 space-y-2 border border-slate-800">
                                    <p className="font-semibold text-white mb-2">How to get this:</p>
                                    <ol className="list-decimal list-inside space-y-1 ml-1">
                                        <li>Go to <a href="https://developers.tiktok.com/" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">TikTok for Developers</a>.</li>
                                        <li>Log in and click <strong>My Apps</strong> → <strong>Create App</strong>.</li>
                                        <li>In "Products", add <strong>Login Kit</strong> and <strong>Video Kit</strong>.</li>
                                        <li>Go to <strong>App Settings</strong>.</li>
                                        <li>Add Redirect URI: <code>{window.location.origin}</code></li>
                                        <li>Submit for review (sandbox mode works instantly).</li>
                                        <li>Copy the <strong>Client Key</strong> (not Client Secret) and paste it above.</li>
                                    </ol>
                                </div>
                            </div>
                        )}

                        {activeTab === 'instagram' && (
                            <div className="animate-in fade-in slide-in-from-left-4 duration-300">
                                <label className="block text-sm font-medium text-slate-300 mb-2">Instagram App ID</label>
                                <input 
                                    type="text" 
                                    value={config.instagramClientId}
                                    onChange={(e) => handleChange('instagramClientId', e.target.value)}
                                    placeholder="e.g., 9876543210"
                                    className="w-full bg-[#0D0D14] border border-slate-700 rounded-lg px-4 py-3 text-white focus:border-pink-500 focus:outline-none transition-colors font-mono text-sm"
                                />
                                <div className="mt-4 bg-slate-800/50 rounded-lg p-4 text-sm text-slate-400 space-y-2 border border-slate-800">
                                    <p className="font-semibold text-white mb-2">How to get this:</p>
                                    <ol className="list-decimal list-inside space-y-1 ml-1">
                                        <li>Go to <a href="https://developers.facebook.com/" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">Meta for Developers</a>.</li>
                                        <li>Create a new App (Select <strong>Consumer</strong> type).</li>
                                        <li>Set up <strong>Instagram Basic Display</strong> product.</li>
                                        <li>Scroll to "User Token Generator" or "Client OAuth Settings".</li>
                                        <li>Add Valid OAuth Redirect URIs: <code>{window.location.origin}/</code></li>
                                        <li>Copy the <strong>Instagram App ID</strong> and paste it above.</li>
                                    </ol>
                                </div>
                            </div>
                        )}
                    </div>
                    
                    <div className="lg:w-1/3 space-y-6">
                        <div className="bg-slate-800/30 border border-slate-800 p-5 rounded-xl">
                            <h3 className="text-white font-bold mb-2 flex items-center gap-2">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-yellow-500" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                                </svg>
                                Important Note
                            </h3>
                            <p className="text-sm text-slate-400 leading-relaxed">
                                Keys entered here are saved to your browser's Local Storage for this prototype. In a production environment, these should be stored securely in environment variables or a backend vault.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AdminSettings;
