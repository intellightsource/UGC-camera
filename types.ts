
export enum CampaignStatus {
  Active = 'Active',
  Paused = 'Paused',
  Completed = 'Completed',
}

export enum ContentType {
  Reaction = 'Reaction',
  Dance = 'Dance',
  Background = 'Background',
}

export type Platform = 'tiktok' | 'youtube' | 'instagram';

export interface Campaign {
  id: string;
  ownerId: string; // Link campaign to specific artist
  artworkUrl: string;
  title: string;
  artist: string;
  status: CampaignStatus;
  liveSince: string;
  createdAt?: string; // ISO timestamp for filtering
  subsLeft: number;
  budgetLeft: number;
  totalBudget: number;
  totalReach: string;
  platforms: Platform[];
  contentType: ContentType;
  genre?: string[]; // Added for Creator View
  vibe?: string[]; // Added for Creator View
  audioUrl?: string; // For player and campaign preview
  snippetAudioUrl?: string; // Pre-trimmed snippet audio for fast creator loading
  snippetStart?: number; // Saved snippet start time
  snippetEnd?: number; // Saved snippet end time
  spotifyUrl?: string; // Optional external link
  soundcloudUrl?: string; // Optional external link
}

export enum UserRole {
    Admin = 'Admin',
    Musician = 'Music Owner',
    Creator = 'Content Creator',
}

export interface ConnectedAccount {
    id: string;
    username: string;
    platform: Platform;
    connectedAt: string;
}

export interface User {
    id: string;
    name: string;
    email: string;
    password?: string;
    role: UserRole;
    avatarUrl: string;
    credits?: number;
    points?: number;
    bio?: string;
    genres?: string[];
    mainPlatform?: string; // Added for Content Creator Onboarding
    contentStyles?: string[]; // Added for Content Creator Onboarding
    socials?: {
        instagram?: string;
        tiktok?: string;
        youtube?: string;
        spotify?: string;
    };
    connectedAccounts?: {
        tiktok?: ConnectedAccount;
        youtube?: ConnectedAccount;
        instagram?: ConnectedAccount;
    };
    joinedAt?: string;
    showEarnings?: boolean;
    hasCompletedOnboarding?: boolean;
}

export interface Opportunity {
  id: string;
  artworkUrl: string;
  title: string;
  artist: string;
  points: number;
  challengeType: string;
  audioWaveUrl: string;
}

export type SubmissionStatus = 'Pending' | 'Approved' | 'Rejected';

export interface Submission {
    id: string;
    userId: string;
    campaignId: string;
    ownerId?: string;
    status: SubmissionStatus;
    submittedAt: string;
    amount: number;
    paidAt?: string; // ISO timestamp when payout occurred
    videoUrl?: string; // Optional: Link to stored video blob
    socialPostUrl?: string; // Link to the live post on TikTok/YT
    stats?: {
        views: number;
        likes: number;
        shares: number;
        lastUpdated: string;
    };
    campaignSnapshot: {
        title: string;
        artist: string;
        artworkUrl: string;
    }
}

// Global Declaration for External Libraries
declare global {
    interface Window {
        lamejs: any;
        RecordRTC: any;
    }
}
