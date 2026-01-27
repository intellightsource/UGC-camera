
import { Campaign, User, Submission } from './types';
import { MOCK_USERS } from './constants';

const DB_NAME = 'FlockLoopDB';
const DB_VERSION = 7; // Incremented to force a clean reset of the stores
const CAMPAIGN_STORE = 'campaigns';
const USER_STORE = 'users';
const SUBMISSION_STORE = 'submissions';

export const openDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      
      // Clear old stores to ensure we remove any corrupted data or old schemas
      if (db.objectStoreNames.contains(CAMPAIGN_STORE)) {
          db.deleteObjectStore(CAMPAIGN_STORE);
      }
      if (db.objectStoreNames.contains(USER_STORE)) {
          db.deleteObjectStore(USER_STORE);
      }
      if (db.objectStoreNames.contains(SUBMISSION_STORE)) {
          db.deleteObjectStore(SUBMISSION_STORE);
      }

      // Re-create stores
      db.createObjectStore(CAMPAIGN_STORE, { keyPath: 'id' });
      db.createObjectStore(USER_STORE, { keyPath: 'id' });
      db.createObjectStore(SUBMISSION_STORE, { keyPath: 'id' });
    };
  });
};

// --- CAMPAIGN OPERATIONS ---

export const saveCampaignToDB = async (campaign: Campaign): Promise<void> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CAMPAIGN_STORE, 'readwrite');
    const store = tx.objectStore(CAMPAIGN_STORE);
    const request = store.put(campaign);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

export const getAllCampaignsFromDB = async (): Promise<Campaign[]> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CAMPAIGN_STORE, 'readonly');
    const store = tx.objectStore(CAMPAIGN_STORE);
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

export const deleteCampaignFromDB = async (id: string): Promise<void> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CAMPAIGN_STORE, 'readwrite');
    const store = tx.objectStore(CAMPAIGN_STORE);
    const request = store.delete(id);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

// --- USER OPERATIONS ---

export const saveUserToDB = async (user: User): Promise<void> => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(USER_STORE, 'readwrite');
        const store = tx.objectStore(USER_STORE);
        const request = store.put(user);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
};

export const getUserFromDB = async (id: string): Promise<User | undefined> => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(USER_STORE, 'readonly');
        const store = tx.objectStore(USER_STORE);
        const request = store.get(id);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
};

export const getAllUsersFromDB = async (): Promise<User[]> => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(USER_STORE, 'readonly');
        const store = tx.objectStore(USER_STORE);
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
};

export const deleteUserFromDB = async (id: string): Promise<void> => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(USER_STORE, 'readwrite');
        const store = tx.objectStore(USER_STORE);
        const request = store.delete(id);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
};

export const seedUsersIfEmpty = async (): Promise<void> => {
    const users = await getAllUsersFromDB();
    if (users.length === 0) {
        for (const user of MOCK_USERS) {
            await saveUserToDB(user);
        }
    }
};

// --- SUBMISSION OPERATIONS ---

export const saveSubmissionToDB = async (submission: Submission): Promise<void> => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(SUBMISSION_STORE, 'readwrite');
        const store = tx.objectStore(SUBMISSION_STORE);
        const request = store.put(submission);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
};

export const getSubmissionsByUserId = async (userId: string): Promise<Submission[]> => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(SUBMISSION_STORE, 'readonly');
        const store = tx.objectStore(SUBMISSION_STORE);
        const request = store.getAll();
        request.onsuccess = () => {
            const all = request.result as Submission[];
            resolve(all.filter(s => s.userId === userId));
        };
        request.onerror = () => reject(request.error);
    });
};

export const getSubmissionsByCampaignId = async (campaignId: string): Promise<Submission[]> => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(SUBMISSION_STORE, 'readonly');
        const store = tx.objectStore(SUBMISSION_STORE);
        const request = store.getAll();
        request.onsuccess = () => {
            const all = request.result as Submission[];
            resolve(all.filter(s => s.campaignId === campaignId));
        };
        request.onerror = () => reject(request.error);
    });
};
