import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  getDocs,
  getFirestore,
  limit,
  query,
  where,
} from 'firebase/firestore/lite';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Keep signed-in session across reloads when browser storage allows it
if (typeof window !== 'undefined') {
  void setPersistence(auth, browserLocalPersistence).catch(() => {
    // Gracefully fall back to in-memory persistence in restricted iframe environments
  });
}

export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({
  prompt: 'select_account',
});

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);

export const signInWithEmail = (email: string, password: string) =>
  signInWithEmailAndPassword(auth, email.trim(), password);

export const signUpWithEmail = async (
  displayName: string,
  email: string,
  password: string
) => {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = displayName.trim();
  if (cleanName) {
    await updateProfile(credential.user, { displayName: cleanName });
  }
  try {
    await sendEmailVerification(credential.user);
  } catch {
    // User can resend verification email from the top banner if initial send is throttled
  }
  return credential;
};

export const resetUserPassword = (email: string) =>
  sendPasswordResetEmail(auth, email.trim());

export const resendCurrentUserVerification = async () => {
  if (!auth.currentUser) {
    throw new Error('No active account found.');
  }
  await sendEmailVerification(auth.currentUser);
};

export const refreshCurrentUserSession = async () => {
  if (!auth.currentUser) return null;
  await reload(auth.currentUser);
  return auth.currentUser;
};

export const signInAsAnonymousGuest = () => signInAnonymously(auth);

export const logOutUser = () => signOut(auth);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    const q = query(
      collection(db, 'scamReports'),
      where('visibility', '==', 'public'),
      limit(1)
    );
    await getDocs(q);
    return true;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn('Firestore connectivity check skipped (offline or unavailable):', msg);
    return false;
  }
}

if (typeof window !== 'undefined') {
  void testFirestoreConnection();
}
