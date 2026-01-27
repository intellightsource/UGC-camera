
import { Platform } from '../types';

// ------------------------------------------------------------------
// REAL SOCIAL MEDIA INTEGRATION CONFIGURATION
// ------------------------------------------------------------------
// To make this work for real:
// 1. Register your app on Google Cloud Console, TikTok Developers, and Meta for Developers.
// 2. Replace the 'YOUR_...' placeholders below with your actual Client IDs.
// 3. Ensure your Redirect URI matches window.location.origin (e.g., http://localhost:5173 or your production domain).
// ------------------------------------------------------------------

const FLOCKLOOP_SOCIAL_CONFIG_KEY = 'FLOCKLOOP_SOCIAL_CONFIG';

const getStoredConfig = () => {
    try {
        const stored = localStorage.getItem(FLOCKLOOP_SOCIAL_CONFIG_KEY);
        if (stored) return JSON.parse(stored);
    } catch (e) {
        console.warn("Error reading social config", e);
    }
    return {};
};

export const SOCIAL_CONFIG = {
  youtube: {
    // Google Cloud Console > APIs & Services > Credentials
    clientId: 'YOUR_GOOGLE_CLIENT_ID', 
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    // Scopes for reading analytics and uploading videos
    scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly',
  },
  tiktok: {
    // TikTok for Developers > My Apps
    clientId: 'YOUR_TIKTOK_CLIENT_KEY', 
    authUrl: 'https://www.tiktok.com/v2/auth/authorize/',
    // Scopes for user info and video management
    scope: 'user.info.basic,video.list,video.upload',
  },
  instagram: {
    // Meta for Developers > Instagram Basic Display
    clientId: 'YOUR_INSTAGRAM_CLIENT_ID', 
    authUrl: 'https://api.instagram.com/oauth/authorize',
    // Scopes for profile and media access
    scope: 'user_profile,user_media',
  }
};

/**
 * Initiates the Real OAuth2 Authorization Code Flow.
 * 
 * @param platform The platform to connect to.
 * @returns {boolean} True if redirecting to real provider, False if using simulation (due to missing keys).
 */
export const initiateSocialAuth = (platform: Platform): boolean => {
    // 1. Validate Platform Support
    if (platform !== 'youtube' && platform !== 'tiktok' && platform !== 'instagram') {
        console.warn(`Real auth not fully implemented for ${platform} yet.`);
        return false;
    }

    const baseConfig = SOCIAL_CONFIG[platform];
    const storedConfig = getStoredConfig();
    const redirectUri = window.location.origin; // In production, this should be a specific route like /auth/callback

    // Merge stored config
    let clientId = baseConfig.clientId;
    if (platform === 'youtube' && storedConfig.youtubeClientId) clientId = storedConfig.youtubeClientId;
    if (platform === 'tiktok' && storedConfig.tiktokClientKey) clientId = storedConfig.tiktokClientKey;
    if (platform === 'instagram' && storedConfig.instagramClientId) clientId = storedConfig.instagramClientId;

    // 2. Check for Placeholder Keys (Dev Mode Fallback)
    if (!clientId || clientId.startsWith('YOUR_')) {
        console.groupCollapsed(`[Social Auth] Real ${platform} integration skipped`);
        console.log(`To enable real auth, update Admin Settings with your Client ID.`);
        console.log(`Current Config:`, baseConfig);
        console.groupEnd();
        return false; // Signal to Caller: "Keys missing, please simulate"
    }

    // 3. Construct the OAuth URL
    const params = new URLSearchParams({
        response_type: 'code',
        redirect_uri: redirectUri,
        scope: baseConfig.scope,
        state: `platform=${platform}&nonce=${Date.now()}` // Persist state across redirect
    });

    // Handle platform-specific parameter names
    if (platform === 'tiktok') {
        params.set('client_key', clientId); // TikTok uses client_key
    } else {
        params.set('client_id', clientId); // Standard OAuth uses client_id
    }

    // 4. Redirect the User
    const fullAuthUrl = `${baseConfig.authUrl}?${params.toString()}`;
    console.log(`Redirecting to ${platform} for auth:`, fullAuthUrl);
    
    // In a full implementation, we would redirect. 
    // For this prototype, we'll log it and let the simulation run unless explicitly uncommented.
    // window.location.href = fullAuthUrl; 
    
    return true;
};
