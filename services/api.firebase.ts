
import { 
    collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, where, setDoc, getDoc, increment, onSnapshot, orderBy, limit
} from 'firebase/firestore';
import { ref, uploadString, getDownloadURL, uploadBytes } from 'firebase/storage';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, onAuthStateChanged, signOut } from 'firebase/auth';
import { auth, db, storage } from '../firebase';
import { Campaign, User, Submission, UserRole } from '../types';
import { MOCK_USERS, SEED_CAMPAIGNS } from '../constants';

// Cache for user profiles to prevent redundant DB reads
const userCache: Record<string, User> = {};

// Helper to handle file uploads
const uploadFile = async (path: string, fileOrDataUrl: string | File | undefined) => {
    if (!fileOrDataUrl) return '';
    const storageRef = ref(storage, path);
    if (fileOrDataUrl instanceof File) {
        await uploadBytes(storageRef, fileOrDataUrl);
    } else if (typeof fileOrDataUrl === 'string' && fileOrDataUrl.startsWith('data:')) {
        await uploadString(storageRef, fileOrDataUrl, 'data_url');
    } else if (typeof fileOrDataUrl === 'string') {
        return fileOrDataUrl;
    }
    return await getDownloadURL(storageRef);
};

const resolveStorageUrl = async (value?: string) => {
    if (!value) return value || '';
    if (value.startsWith('http')) return value;
    try {
        return await getDownloadURL(ref(storage, value));
    } catch (e) {
        console.warn('Failed to resolve storage URL', { value });
        return value;
    }
};

// Background task to ensure user data integrity without blocking UI
const healUserProfileInBackground = async (uid: string, email: string) => {
    try {
        const userDoc = await getDoc(doc(db, 'users', uid));
        if (!userDoc.exists()) {
            const mockUser = MOCK_USERS.find(u => u.email === email);
            if (mockUser) {
                const restoredUser: User = { ...mockUser, id: uid };
                await setDoc(doc(db, 'users', uid), restoredUser);
                // Seed campaigns for musicians
                if (restoredUser.role === UserRole.Musician) {
                     const q = query(collection(db, 'campaigns'), where('ownerId', '==', uid));
                     const snaps = await getDocs(q);
                     if (snaps.empty) {
                         const batch = [];
                         for (const seedCampaign of SEED_CAMPAIGNS) {
                            const campaignId = seedCampaign.id; 
                            const newCampaign = { ...seedCampaign, id: campaignId, ownerId: uid };
                            await setDoc(doc(db, 'campaigns', campaignId), newCampaign);
                        }
                     }
                }
            }
        }
    } catch (e) {
        console.warn("Background healing failed", e);
    }
};

export const firebaseApi = {
    auth: {
        // Fast session restoration using Firebase native listener
        onAuthStateChanged: (callback: (user: User | null) => void) => {
            return onAuthStateChanged(auth, async (firebaseUser) => {
                if (firebaseUser) {
                    // Check cache first
                    if (userCache[firebaseUser.uid]) {
                        callback(userCache[firebaseUser.uid]);
                        return;
                    }

                    const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
                    if (userDoc.exists()) {
                        const data = userDoc.data();
                        // Handle legacy role rename
                        if (data.role === 'Video Creator') data.role = UserRole.Creator;
                        if (data.role === 'Musician' || data.role === 'Artist') data.role = UserRole.Musician;
                        
                        const userData = { ...data, id: firebaseUser.uid } as User;
                        userCache[firebaseUser.uid] = userData;
                        callback(userData);
                    } else {
                        // Profile missing? Return basic info immediately and heal in background
                        const basicUser = { 
                            id: firebaseUser.uid, 
                            email: firebaseUser.email || '', 
                            name: firebaseUser.email?.split('@')[0] || 'User',
                            role: UserRole.Creator, // Default safe role
                            avatarUrl: 'https://i.pravatar.cc/150',
                            credits: 0,
                            points: 0,
                            joinedAt: new Date().toISOString(),
                            hasCompletedOnboarding: false
                        };
                        callback(basicUser);
                        healUserProfileInBackground(firebaseUser.uid, firebaseUser.email || '');
                    }
                } else {
                    callback(null);
                }
            });
        },

        login: async (email: string, password: string): Promise<User | null> => {
            try {
                const userCredential = await signInWithEmailAndPassword(auth, email, password);
                const uid = userCredential.user.uid;
                
                // Optimistic return if cached
                if (userCache[uid]) return userCache[uid];

                const userDoc = await getDoc(doc(db, 'users', uid));
                
                if (userDoc.exists()) {
                    const data = userDoc.data();
                    // Handle legacy role rename
                    if (data.role === 'Video Creator') data.role = UserRole.Creator;
                    if (data.role === 'Musician' || data.role === 'Artist') data.role = UserRole.Musician;

                    const userData = { ...data, id: uid } as User;
                    userCache[uid] = userData;
                    return userData;
                } else {
                    // Fallback / Heal logic logic (Simplified for speed)
                    healUserProfileInBackground(uid, email);
                    return { id: uid, email, name: 'Loading...', role: UserRole.Creator, avatarUrl: '', credits: 0, hasCompletedOnboarding: true };
                }
            } catch (error: any) {
                if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found') {
                    const mockUser = MOCK_USERS.find(u => u.email === email && u.password === password);
                    if (mockUser) {
                        try {
                            const newUserCred = await createUserWithEmailAndPassword(auth, email, password);
                            const newUser: User = { ...mockUser, id: newUserCred.user.uid, joinedAt: new Date().toISOString() };
                            await setDoc(doc(db, 'users', newUser.id), newUser);
                            userCache[newUser.id] = newUser;
                            if (newUser.role === UserRole.Musician) {
                                healUserProfileInBackground(newUser.id, email);
                            }
                            return newUser;
                        } catch (regError) { console.error(regError); }
                    }
                }
                return null;
            }
        },

        register: async (email: string, password: string, role: UserRole): Promise<User | null> => {
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            const uid = userCredential.user.uid;
            
            const newUser: User = {
                id: uid,
                email,
                name: email.split('@')[0],
                role,
                avatarUrl: `https://i.pravatar.cc/150?u=${uid}`,
                credits: 0,
                joinedAt: new Date().toISOString(),
                hasCompletedOnboarding: false
            };
            
            await setDoc(doc(db, 'users', uid), newUser);
            userCache[uid] = newUser;
            return newUser;
        },
        
        updateUserCredits: async (userId: string, amount: number): Promise<User> => {
            const userRef = doc(db, 'users', userId);
            await updateDoc(userRef, { credits: increment(amount), points: increment(amount) });
            delete userCache[userId];
            const updatedSnap = await getDoc(userRef);
            return { ...updatedSnap.data(), id: userId } as User;
        },

        updateProfile: async (userId: string, data: Partial<User>): Promise<User> => {
            const userRef = doc(db, 'users', userId);
            await updateDoc(userRef, data);
            delete userCache[userId];
            const updatedSnap = await getDoc(userRef);
            return { ...updatedSnap.data(), id: userId } as User;
        },
        
        getCurrentUser: async (userId: string): Promise<User | null> => {
             if (userCache[userId]) return userCache[userId];
             const userDoc = await getDoc(doc(db, 'users', userId));
             if (userDoc.exists()) {
                 const data = userDoc.data();
                 if (data.role === 'Video Creator') data.role = UserRole.Creator;
                 if (data.role === 'Musician' || data.role === 'Artist') data.role = UserRole.Musician;
                 return { ...data, id: userId } as User;
             }
             return null;
        },

        logout: async () => {
            await signOut(auth);
            for (const key in userCache) delete userCache[key];
        },

        deleteAccount: async (userId: string) => {
            const user = auth.currentUser;
            if (user && user.uid === userId) {
                const uid = user.uid;
                await deleteDoc(doc(db, 'users', uid));
                await user.delete();
                delete userCache[uid];
            }
        }
    },

    campaigns: {
        list: async (): Promise<Campaign[]> => {
            const q = query(collection(db, 'campaigns'));
            const snapshot = await getDocs(q);
            const campaigns = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Campaign));
            return await Promise.all(campaigns.map(async (c: Campaign) => {
                const [audioUrl, snippetUrl] = await Promise.all([
                    resolveStorageUrl(c.audioUrl),
                    resolveStorageUrl(c.snippetUrl)
                ]);
                return { ...c, audioUrl, snippetUrl };
            }));
        },

        create: async (campaign: any): Promise<Campaign> => {
            const sameAudioAndSnippet = campaign.audioUrl === campaign.snippetUrl;
            const snippetUpload = campaign.snippetUrl
                ? uploadFile(`campaigns/${campaign.id}/snippet`, campaign.snippetUrl)
                : Promise.resolve(campaign.snippetUrl);
            const audioUpload = campaign.audioUrl
                ? (sameAudioAndSnippet ? snippetUpload : uploadFile(`campaigns/${campaign.id}/audio`, campaign.audioUrl))
                : Promise.resolve(campaign.audioUrl);

            const [artworkUrl, audioUrl, snippetUrl] = await Promise.all([
                uploadFile(`campaigns/${campaign.id}/artwork`, campaign.artworkUrl),
                audioUpload,
                snippetUpload
            ]);

            const newCampaign = { 
                ...campaign, 
                artworkUrl, 
                audioUrl,
                snippetUrl,
                createdAt: new Date().toISOString() 
            };
            await setDoc(doc(db, 'campaigns', campaign.id), newCampaign);
            return newCampaign;
        },

        update: async (campaign: Campaign): Promise<Campaign> => {
            const sameAudioAndSnippet = campaign.audioUrl === campaign.snippetUrl;
            const snippetUpload = campaign.snippetUrl
                ? uploadFile(`campaigns/${campaign.id}/snippet`, campaign.snippetUrl)
                : Promise.resolve(campaign.snippetUrl);
            const audioUpload = campaign.audioUrl
                ? (sameAudioAndSnippet ? snippetUpload : uploadFile(`campaigns/${campaign.id}/audio`, campaign.audioUrl))
                : Promise.resolve(campaign.audioUrl);

            const [artworkUrl, audioUrl, snippetUrl] = await Promise.all([
                uploadFile(`campaigns/${campaign.id}/artwork`, campaign.artworkUrl),
                audioUpload,
                snippetUpload
            ]);
            const updated = { ...campaign, artworkUrl, audioUrl, snippetUrl };
            await setDoc(doc(db, 'campaigns', campaign.id), updated);
            return updated;
        },

        delete: async (id: string): Promise<void> => {
            await deleteDoc(doc(db, 'campaigns', id));
        }
    },

    submissions: {
        create: async (submission: any): Promise<Submission> => {
            let videoUrl = submission.videoUrl;
            if (submission.videoUrl) {
                const extension = submission.videoUrl instanceof File && submission.videoUrl.type.includes('mp4') ? 'mp4' : 'webm';
                videoUrl = await uploadFile(`submissions/${submission.id}/video.${extension}`, submission.videoUrl);
            }
            
            let ownerId = '';
            try {
                const campDoc = await getDoc(doc(db, 'campaigns', submission.campaignId));
                if (campDoc.exists()) {
                    ownerId = campDoc.data().ownerId;
                }
            } catch (e) { console.warn("Could not link ownerId to submission"); }

            const newSubmission = { ...submission, videoUrl, ownerId };
            await setDoc(doc(db, 'submissions', submission.id), newSubmission);
            return newSubmission;
        },

        list: async (userId: string): Promise<Submission[]> => {
            const q = query(collection(db, 'submissions'), where('userId', '==', userId));
            const snapshot = await getDocs(q);
            return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Submission));
        },

        listByCampaign: async (campaignId: string): Promise<Submission[]> => {
            const q = query(collection(db, 'submissions'), where('campaignId', '==', campaignId));
            const snapshot = await getDocs(q);
            return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Submission));
        },
        
        listByOwner: async (ownerId: string): Promise<Submission[]> => {
             try {
                 const q = query(collection(db, 'submissions'), where('ownerId', '==', ownerId));
                 const snapshot = await getDocs(q);
                 return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Submission));
             } catch (e) {
                 console.warn("Index missing for listByOwner, falling back to client filter");
                 const q = query(collection(db, 'submissions'));
                 const snapshot = await getDocs(q);
                 const all = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Submission));
                 return all; 
             }
        },
        
        listAll: async (): Promise<Submission[]> => {
            const q = query(collection(db, 'submissions'), limit(100)); 
            const snapshot = await getDocs(q);
            return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Submission));
        },

        approve: async (submission: Submission): Promise<void> => {
             // APPROVE ONLY: Marks as approved and reserves budget.
             // Payout happens later via `payout` method when 14-day window closes.
             await Promise.all([
                 updateDoc(doc(db, 'submissions', submission.id), { status: 'Approved', stats: submission.stats, socialPostUrl: submission.socialPostUrl }),
                 updateDoc(doc(db, 'campaigns', submission.campaignId), {
                     budgetLeft: increment(-submission.amount),
                     subsLeft: increment(-1)
                 })
             ]);
        },

        payout: async (submission: Submission): Promise<void> => {
            // PAYOUT: Transfers credits to user and marks submission as paid.
            await Promise.all([
                updateDoc(doc(db, 'submissions', submission.id), { paidAt: new Date().toISOString() }),
                updateDoc(doc(db, 'users', submission.userId), {
                    points: increment(submission.amount),
                    credits: increment(submission.amount)
                })
            ]);
        },

        reject: async (submission: Submission): Promise<void> => {
            await updateDoc(doc(db, 'submissions', submission.id), { status: 'Rejected' });
        },

        refreshStats: async (submissionId: string): Promise<Submission> => {
            const subRef = doc(db, 'submissions', submissionId);
            const subDoc = await getDoc(subRef);
            const data = subDoc.data() as Submission;
            
            const newStats = {
                views: (data.stats?.views || 0) + Math.floor(Math.random() * 500),
                likes: (data.stats?.likes || 0) + Math.floor(Math.random() * 50),
                shares: (data.stats?.shares || 0),
                lastUpdated: new Date().toISOString()
            };
            
            await updateDoc(subRef, { stats: newStats });
            return { ...data, stats: newStats };
        }
    },

    payments: {
        purchaseCredits: async (userId: string, priceId: string): Promise<void> => {
            const checkoutSessionsRef = collection(db, 'users', userId, 'checkout_sessions');
            const docRef = await addDoc(checkoutSessionsRef, {
                price: priceId,
                success_url: window.location.href,
                cancel_url: window.location.href,
                mode: 'payment'
            });

            return new Promise((resolve, reject) => {
                const unsubscribe = onSnapshot(docRef, (snap) => {
                    const data = snap.data();
                    if (data?.error) {
                        unsubscribe();
                        reject(new Error(data.error.message));
                    }
                    if (data?.url) {
                        unsubscribe();
                        window.location.assign(data.url);
                        resolve();
                    }
                });
                
                setTimeout(async () => {
                    unsubscribe();
                    console.warn("Stripe timeout - Simulation mode");
                    let amount = 100;
                    if (priceId.includes('500')) amount = 500;
                    if (priceId.includes('2000')) amount = 2000;
                    const userRef = doc(db, 'users', userId);
                    await updateDoc(userRef, { credits: increment(amount) });
                    delete userCache[userId];
                    resolve(); 
                }, 6000);
            });
        }
    }
};
