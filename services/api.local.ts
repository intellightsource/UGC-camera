
import { 
    getAllCampaignsFromDB, 
    saveCampaignToDB, 
    deleteCampaignFromDB,
    getAllUsersFromDB,
    saveUserToDB,
    getUserFromDB,
    deleteUserFromDB,
    saveSubmissionToDB,
    getSubmissionsByUserId,
    getSubmissionsByCampaignId,
    openDB
} from '../db';
import { Campaign, User, Submission, UserRole } from '../types';
import { MOCK_USERS, SEED_CAMPAIGNS } from '../constants';

// Initialization logic to seed DB if empty
const initialize = async () => {
    const users = await getAllUsersFromDB();
    if (users.length === 0) {
        for (const u of MOCK_USERS) await saveUserToDB(u);
    }
    const campaigns = await getAllCampaignsFromDB();
    if (campaigns.length === 0) {
        for (const c of SEED_CAMPAIGNS) await saveCampaignToDB(c);
    }
};

export const api = {
    auth: {
        login: async (email: string, password: string): Promise<User | null> => {
            await initialize();
            const users = await getAllUsersFromDB();
            const user = users.find(u => u.email === email && u.password === password);
            return user || null;
        },
        register: async (email: string, password: string, role: UserRole): Promise<User | null> => {
            await initialize();
            const users = await getAllUsersFromDB();
            if (users.find(u => u.email === email)) {
                throw new Error("User already exists");
            }
            
            const newUser: User = {
                id: `user-${Date.now()}`,
                name: email.split('@')[0],
                email,
                password,
                role,
                avatarUrl: `https://i.pravatar.cc/150?u=${email}`,
                credits: 0,
                joinedAt: new Date().toISOString(),
                hasCompletedOnboarding: false
            };
            
            await saveUserToDB(newUser);
            return newUser;
        },
        updateUserCredits: async (userId: string, amount: number): Promise<User> => {
            const user = await getUserFromDB(userId);
            if (!user) throw new Error("User not found");
            const updated = { ...user, credits: (user.credits || 0) + amount, points: (user.points || 0) + amount };
            await saveUserToDB(updated);
            return updated;
        },
        updateProfile: async (userId: string, data: Partial<User>): Promise<User> => {
            const user = await getUserFromDB(userId);
            if (!user) throw new Error("User not found");
            const updated = { ...user, ...data };
            await saveUserToDB(updated);
            return updated;
        },
        getCurrentUser: async (userId: string): Promise<User | null> => {
            await initialize();
            return await getUserFromDB(userId) || null;
        },
        deleteAccount: async (userId: string): Promise<void> => {
            await deleteUserFromDB(userId);
        }
    },
    campaigns: {
        list: async (): Promise<Campaign[]> => {
            await initialize();
            const campaigns = await getAllCampaignsFromDB();
            // Convert stored File/Blob objects to Blob URLs for the UI
            return campaigns.map(c => {
                 if (c.audioUrl && (c.audioUrl as any) instanceof Blob) {
                     const audioUrl = URL.createObjectURL(c.audioUrl as any);
                     const snippetUrl = c.snippetUrl && (c.snippetUrl as any) instanceof Blob
                        ? URL.createObjectURL(c.snippetUrl as any)
                        : c.snippetUrl;
                     return { ...c, audioUrl, snippetUrl };
                 }
                 if (c.snippetUrl && (c.snippetUrl as any) instanceof Blob) {
                     return { ...c, snippetUrl: URL.createObjectURL(c.snippetUrl as any) };
                 }
                 return c;
            });
        },
        create: async (campaign: Campaign): Promise<Campaign> => {
            const newCampaign = { ...campaign, createdAt: new Date().toISOString() };
            await saveCampaignToDB(newCampaign);
            
            // Return a version usable by UI immediately (converting File to Blob URL)
            if (newCampaign.audioUrl && (newCampaign.audioUrl as any) instanceof Blob) {
                 const audioUrl = URL.createObjectURL(newCampaign.audioUrl as any);
                 const snippetUrl = newCampaign.snippetUrl && (newCampaign.snippetUrl as any) instanceof Blob
                    ? URL.createObjectURL(newCampaign.snippetUrl as any)
                    : newCampaign.snippetUrl;
                 return { ...newCampaign, audioUrl, snippetUrl };
            }
            if (newCampaign.snippetUrl && (newCampaign.snippetUrl as any) instanceof Blob) {
                 return { ...newCampaign, snippetUrl: URL.createObjectURL(newCampaign.snippetUrl as any) };
            }
            return newCampaign;
        },
        update: async (campaign: Campaign): Promise<Campaign> => {
            await saveCampaignToDB(campaign);
            // Return usable URL version if needed, though usually update doesn't immediately reflect in same-view list without refetch in some patterns
            if (campaign.audioUrl && (campaign.audioUrl as any) instanceof Blob) {
                 const audioUrl = URL.createObjectURL(campaign.audioUrl as any);
                 const snippetUrl = campaign.snippetUrl && (campaign.snippetUrl as any) instanceof Blob
                    ? URL.createObjectURL(campaign.snippetUrl as any)
                    : campaign.snippetUrl;
                 return { ...campaign, audioUrl, snippetUrl };
            }
            if (campaign.snippetUrl && (campaign.snippetUrl as any) instanceof Blob) {
                 return { ...campaign, snippetUrl: URL.createObjectURL(campaign.snippetUrl as any) };
            }
            return campaign;
        },
        delete: async (id: string): Promise<void> => {
            await deleteCampaignFromDB(id);
        }
    },
    submissions: {
        create: async (submission: any): Promise<Submission> => {
            // Enforce Pending status and new Timestamp to prevent client-side state issues
            const processedSubmission = { 
                ...submission,
                status: 'Pending',
                submittedAt: new Date().toISOString()
            };
            
            // Ensure we keep the File object for efficient local storage in IndexedDB
            await saveSubmissionToDB(processedSubmission);
            return processedSubmission;
        },
        list: async (userId: string): Promise<Submission[]> => {
            const subs = await getSubmissionsByUserId(userId);
            return subs.map(s => {
                // If stored as Blob/File, create a URL for playback
                if (s.videoUrl && (s.videoUrl as any) instanceof Blob) {
                    return { ...s, videoUrl: URL.createObjectURL(s.videoUrl as any) };
                }
                return s;
            });
        },
        listByCampaign: async (campaignId: string): Promise<Submission[]> => {
            const subs = await getSubmissionsByCampaignId(campaignId);
            return subs.map(s => {
                // If stored as Blob/File, create a URL for playback
                if (s.videoUrl && (s.videoUrl as any) instanceof Blob) {
                    return { ...s, videoUrl: URL.createObjectURL(s.videoUrl as any) };
                }
                return s;
            });
        },
        approve: async (submission: Submission): Promise<void> => {
            // Only update status and reserve budget. No payout yet.
            const updated = { ...submission, status: 'Approved' as const };
            await saveSubmissionToDB(updated);
            
            // Deduct from Campaign Budget & Subs Left
            const campaigns = await getAllCampaignsFromDB();
            const campaign = campaigns.find(c => c.id === submission.campaignId);
            if (campaign) {
                 const updatedCampaign = {
                     ...campaign,
                     budgetLeft: Math.max(0, (campaign.budgetLeft || 0) - submission.amount),
                     subsLeft: Math.max(0, (campaign.subsLeft || 0) - 1)
                 };
                 await saveCampaignToDB(updatedCampaign);
            }
        },
        payout: async (submission: Submission): Promise<void> => {
            // Actual credit transfer
            const updated = { ...submission, paidAt: new Date().toISOString() };
            await saveSubmissionToDB(updated);

            const user = await getUserFromDB(submission.userId);
            if (user) {
                const updatedUser = { 
                    ...user, 
                    points: (user.points || 0) + submission.amount,
                    credits: (user.credits || 0) + submission.amount
                };
                await saveUserToDB(updatedUser);
            }
        },
        reject: async (submission: Submission): Promise<void> => {
            const updated = { ...submission, status: 'Rejected' as const };
            await saveSubmissionToDB(updated);
        },
        // Simulate fetching updated stats from Social Platform API
        refreshStats: async (submissionId: string): Promise<Submission> => {
            const db = await openDB();
            const tx = db.transaction('submissions', 'readwrite');
            const store = tx.objectStore('submissions');
            
            return new Promise((resolve, reject) => {
                const req = store.get(submissionId);
                req.onsuccess = () => {
                    const submission = req.result as Submission;
                    if (submission && submission.stats) {
                        // Simulate viral growth
                        const newViews = submission.stats.views + Math.floor(Math.random() * 500) + 50;
                        const newLikes = submission.stats.likes + Math.floor(Math.random() * 50) + 5;
                        
                        const updated = {
                            ...submission,
                            stats: {
                                ...submission.stats,
                                views: newViews,
                                likes: newLikes,
                                lastUpdated: new Date().toISOString()
                            }
                        };
                        store.put(updated);
                        
                        // Fix URL for return
                        if (updated.videoUrl && (updated.videoUrl as any) instanceof Blob) {
                            resolve({ ...updated, videoUrl: URL.createObjectURL(updated.videoUrl as any) });
                        } else {
                            resolve(updated);
                        }
                    } else {
                        // Fallback if no stats exist yet
                        resolve(submission);
                    }
                };
                req.onerror = () => reject(req.error);
            });
        }
    },
    payments: {
        purchaseCredits: async (userId: string, priceId: string): Promise<void> => {
            // Mock implementation
            const user = await getUserFromDB(userId);
            if (user) {
                const amount = 50; 
                const updatedUser = { ...user, credits: (user.credits || 0) + amount };
                await saveUserToDB(updatedUser);
            }
        }
    }
};
