import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase';
import { ADMIN_EMAIL } from '../config/featureFlags';
import { UserAccount, UserRole } from '../types/arcade';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrors';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  account: UserAccount | null;
  signingIn: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<UserAccount | null>;
  signOutUser: () => Promise<void>;
  switchAccountType: (nextType: 'player' | 'developer') => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const hydrateAccount = useCallback(async (user: User): Promise<UserAccount> => {
    const isAdminEmail =
      (user.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase() && user.emailVerified;
    const pubRef = doc(db, 'users_public', user.uid);
    const privRef = doc(db, 'users_private', user.uid);

    try {
      const [pubSnap, privSnap] = await Promise.all([getDoc(pubRef), getDoc(privRef)]);
      const rawName = (user.displayName || user.email?.split('@')[0] || 'Jugador Nexus').trim();
      const safeUsername = (rawName.length >= 2 ? rawName : 'Jugador Nexus').slice(0, 40);
      const safeAvatar = user.photoURL ? user.photoURL.slice(0, 500) : undefined;

      if (!pubSnap.exists()) {
        await setDoc(pubRef, {
          uid: user.uid,
          username: safeUsername,
          ...(safeAvatar ? { avatarUrl: safeAvatar } : {}),
          bio: 'Creador y jugador en Nexus Arcade.',
          accountType: 'player',
          isVerifiedDev: false,
          badges: ['Fundador'],
          followersCount: 0,
          totalPlays: 0,
          updatedAt: serverTimestamp(),
        });
      }

      if (!privSnap.exists()) {
        await setDoc(privRef, {
          uid: user.uid,
          email: (user.email || '').slice(0, 254),
          role: 'player',
          consentAds: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const pubData = pubSnap.exists() ? pubSnap.data() : null;
      const privData = privSnap.exists() ? privSnap.data() : null;
      const role: UserRole = isAdminEmail
        ? 'admin'
        : ((privData?.role as UserRole) === 'developer' ? 'developer' : 'player');

      const hydrated: UserAccount = {
        uid: user.uid,
        email: user.email || '',
        username: String(pubData?.username || safeUsername),
        avatarUrl: pubData?.avatarUrl ? String(pubData.avatarUrl) : safeAvatar,
        role,
        isAdmin: isAdminEmail,
        badges: Array.isArray(pubData?.badges) ? pubData.badges.map(String) : ['Fundador'],
        consentAds: Boolean(privData?.consentAds),
      };
      setAccount(hydrated);
      return hydrated;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users_private/${user.uid}`);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          await hydrateAccount(user);
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Error cargando perfil.');
        }
      } else {
        setAccount(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [hydrateAccount]);

  const signInWithGoogle = useCallback(async (): Promise<UserAccount | null> => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        return await hydrateAccount(cred.user);
      }
      return null;
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google.');
      return null;
    } finally {
      setSigningIn(false);
    }
  }, [hydrateAccount]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setAccount(null);
  }, []);

  const switchAccountType = useCallback(
    async (nextType: 'player' | 'developer') => {
      if (!account) return;
      try {
        await Promise.all([
          updateDoc(doc(db, 'users_public', account.uid), {
            accountType: nextType,
            updatedAt: serverTimestamp(),
          }),
          updateDoc(doc(db, 'users_private', account.uid), {
            role: nextType,
            updatedAt: serverTimestamp(),
          }),
        ]);
        setAccount((prev) => (prev ? { ...prev, role: prev.isAdmin ? 'admin' : nextType } : prev));
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users_private/${account.uid}`);
      }
    },
    [account],
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        account,
        signingIn,
        authError,
        signInWithGoogle,
        signOutUser,
        switchAccountType,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
