
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyCxvm2_06l3ccQdpqxqNTCLFV1aJZT2e6A",
  authDomain: "flock-loop-app.firebaseapp.com",
  projectId: "flock-loop-app",
  storageBucket: "flock-loop-app.firebasestorage.app",
  messagingSenderId: "75310546308",
  appId: "1:75310546308:web:9027863af26431826171d1",
  measurementId: "G-3S5SZCFQNN"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Export services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
