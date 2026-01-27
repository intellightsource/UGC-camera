
import { api as localApi } from './api.local';
import { firebaseApi } from './api.firebase';
import { User, Submission, UserRole } from '../types';

// --- CONFIGURATION ---
const USE_FIREBASE = true; 
// ---------------------

// Add missing payments types to the interface if they aren't there implicitly
// This ensures TypeScript knows about the new method
interface ApiInterface {
    auth: {
        login: (e: string, p: string) => Promise<User | null>;
        register: (e: string, p: string, role: UserRole) => Promise<User | null>;
        updateUserCredits: (uid: string, amount: number) => Promise<User>;
        updateProfile: (userId: string, data: Partial<User>) => Promise<User>;
        getCurrentUser: (uid: string) => Promise<User | null>;
        onAuthStateChanged?: (callback: (user: User | null) => void) => () => void;
        logout?: () => Promise<void>;
        deleteAccount: (userId: string) => Promise<void>;
    };
    campaigns: typeof firebaseApi.campaigns;
    submissions: typeof firebaseApi.submissions & {
        listByOwner?: (ownerId: string) => Promise<Submission[]>;
    };
    payments?: {
        purchaseCredits: (userId: string, priceId: string) => Promise<void>;
    }
}

// Export the chosen implementation
export const api = (USE_FIREBASE ? firebaseApi : localApi) as ApiInterface;
