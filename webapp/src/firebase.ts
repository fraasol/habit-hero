// src/firebase.ts
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyB-nWwdRc9PrrwU8oAScNnrW5eEaVM6PII",
  authDomain: "habit-hero-3b574.firebaseapp.com",
  projectId: "habit-hero-3b574",
  storageBucket: "habit-hero-3b574.firebasestorage.app",
  messagingSenderId: "261135136675",
  appId: "1:261135136675:web:7e1166a9dde2484aabcc16"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const provider = new GoogleAuthProvider();
export const db = getFirestore(app);