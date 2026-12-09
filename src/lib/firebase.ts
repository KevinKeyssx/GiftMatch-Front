import { getApp, getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import {
    getAuth,
    GoogleAuthProvider,
    signInAnonymously,
    type Auth,
} from 'firebase/auth';
import { getFirestore, initializeFirestore, type Firestore } from 'firebase/firestore';

function readRequiredEnv( value: string | undefined, key: string ): string {
    const cleaned = value?.trim() ?? '';
    if ( !cleaned ) {
        throw new Error( `Falta la variable de entorno ${key} en tu archivo .env.` );
    }
    return cleaned;
}

function resolveAuthDomain( configuredDomain: string ): string {
    if ( typeof window === 'undefined' ) {
        return configuredDomain;
    }

    const host = window.location.hostname;
    if (
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host.endsWith( '.firebaseapp.com' ) ||
        host.endsWith( '.web.app' )
    ) {
        return configuredDomain;
    }

    return window.location.host;
}

function createFirestoreClient( firebaseApp: FirebaseApp ): Firestore {
    try {
        return initializeFirestore( firebaseApp, {
            experimentalAutoDetectLongPolling : true,
        });
    } catch {
        return getFirestore( firebaseApp );
    }
}

const configuredAuthDomain: string = readRequiredEnv(
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    'VITE_FIREBASE_AUTH_DOMAIN',
);

const firebaseConfig: FirebaseOptions = {
    apiKey            : readRequiredEnv( import.meta.env.VITE_FIREBASE_API_KEY, 'VITE_FIREBASE_API_KEY' ),
    authDomain        : resolveAuthDomain( configuredAuthDomain ),
    projectId         : readRequiredEnv( import.meta.env.VITE_FIREBASE_PROJECT_ID, 'VITE_FIREBASE_PROJECT_ID' ),
    storageBucket     : readRequiredEnv( import.meta.env.VITE_FIREBASE_STORAGE_BUCKET, 'VITE_FIREBASE_STORAGE_BUCKET' ),
    messagingSenderId : readRequiredEnv( import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID, 'VITE_FIREBASE_MESSAGING_SENDER_ID' ),
    appId             : readRequiredEnv( import.meta.env.VITE_FIREBASE_APP_ID, 'VITE_FIREBASE_APP_ID' ),
    measurementId     : import.meta.env.VITE_FIREBASE_MEASUREMENT_ID?.trim() || undefined,
};

export const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp( firebaseConfig );
export const db: Firestore = createFirestoreClient( app );
export const auth: Auth = getAuth( app );
export const googleAuthProvider: GoogleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export { GoogleAuthProvider, signInAnonymously };
