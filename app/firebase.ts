// app/firebase.ts

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { Platform } from 'react-native';

const firebaseConfig = {
  apiKey: "AIzaSyB-nWwdRc9PrrwU8oAScNnrW5eEaVM6PII",
  authDomain: "habit-hero-3b574.firebaseapp.com",
  projectId: "habit-hero-3b574",
  storageBucket: "habit-hero-3b574.firebasestorage.app",
  messagingSenderId: "261135136675",
  appId: "1:261135136675:web:7e1166a9dde2484aabcc16"
};

// ✅ Evita di inizializzare l'app Firebase più di una volta
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// ✅ Evita di inizializzare auth più di una volta
function createAuth() {
  if (Platform.OS === 'web') {
    const { getAuth } = require('firebase/auth');
    return getAuth(app);
  } else {
    const { getAuth, initializeAuth, getReactNativePersistence } = require('firebase/auth');
    // getAuth() restituisce l'istanza esistente se già inizializzata
    try {
      const AsyncStorage = require('@react-native-async-storage/async-storage').default;
      return initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage)
      });
    } catch (e) {
      // Se già inizializzato, getAuth() restituisce quella esistente
      return getAuth(app);
    }
  }
}

export const auth = createAuth();
export const db = getFirestore(app);