import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

/**
 * Lightweight Firebase Auth-only entry point (CR-STAB-001 Increment 04).
 * Keeps Firestore and Storage SDKs out of the initial unauthenticated bundle.
 */
export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
