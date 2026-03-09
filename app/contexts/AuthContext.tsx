// contexts/AuthContext.tsx
import { createContext, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';  // ← aggiungi questo
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import {
  GoogleAuthProvider,
  signInWithCredential,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore'; // <-- Aggiunti import Firestore
import { auth, db } from '../firebase'; // <-- Aggiunto db

WebBrowser.maybeCompleteAuthSession();

interface AuthContextType {
  user: User | null;
  loading: boolean;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  registerWithEmail: (email: string, pass: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const [_request, response, promptAsync] = Google.useAuthRequest({
    iosClientId: '261135136675-v1oosjkc6bl222fquj8qgn6ljqhph9t6.apps.googleusercontent.com',
    webClientId: '261135136675-9pkngof1qr0mnkt765qgrkk022dh6do1.apps.googleusercontent.com',
    redirectUri: 'com.googleusercontent.apps.261135136675-v1oosjkc6bl222fquj8qgn6ljqhph9t6:/oauth2redirect/google',
  });

  // 1️⃣ Ascolta i cambi di sessione Firebase e gestisce il Documento Utente
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // --- LA MAGIA DEL CODICE AMICO INIZIA QUI ---
        const userRef = doc(db, 'users', firebaseUser.uid);
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) {
          // Se è un utente NUOVO, generiamo il codice e creiamo il documento
          const newCode = Math.random().toString(36).substring(2, 8).toUpperCase();
          await setDoc(userRef, {
            email: firebaseUser.email,
            friendCode: newCode,
            friends: [], // Array vuoto per iniziare
            createdAt: new Date().toISOString()
          });
        } else if (!userSnap.data().friendCode) {
          // Fallback: se tu hai già fatto l'accesso in passato ma non avevi il codice, te lo crea ora
          const newCode = Math.random().toString(36).substring(2, 8).toUpperCase();
          await setDoc(userRef, { friendCode: newCode, friends: [] }, { merge: true });
        }
        // --- FINE MAGIA ---
      }
      
      setUser(firebaseUser);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  // 2️⃣ Gestione risposta Google
  useEffect(() => {
    if (response?.type === 'success') {
      const idToken = response.authentication?.idToken;
      if (idToken) {
        const credential = GoogleAuthProvider.credential(idToken);
        signInWithCredential(auth, credential).catch(console.error);
      }
    }
  }, [response]);

  // 3️⃣ Metodi di Autenticazione
  const loginWithGoogle = async () => {
    if (Platform.OS === 'web') {
      // Web: usa popup nativo Firebase, niente expo-auth-session
      const { signInWithPopup, GoogleAuthProvider } = await import('firebase/auth');
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } else {
      // Mobile: flusso expo-auth-session già funzionante
      await promptAsync();
    }
  };
  const loginWithEmail = async (email: string, pass: string) => { await signInWithEmailAndPassword(auth, email, pass); };
  const registerWithEmail = async (email: string, pass: string) => { await createUserWithEmailAndPassword(auth, email, pass); };
  const logout = async () => { await signOut(auth); };

  return (
    <AuthContext.Provider value={{ user, loading, loginWithGoogle, loginWithEmail, registerWithEmail, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}