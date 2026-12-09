import {
    getRedirectResult,
    onAuthStateChanged as firebaseOnAuthStateChanged,
    signInAnonymously as firebaseSignInAnonymously,
    signInWithPopup,
    signInWithRedirect,
    signOut as firebaseSignOut,
    type User,
} from 'firebase/auth';
import { type AuthenticatedUser, type IAuthService } from '../../application/ports/IAuthService.ts';
import { auth, googleAuthProvider } from './firebaseClient.ts';

const REDIRECT_MARKER_KEY: string = 'giftmatch_google_redirect_pending';

function extractAuthErrorCode( error: unknown ): string {
    if ( typeof error === 'object' && error !== null && 'code' in error ) {
        const rawCode = ( error as { code?: unknown } ).code;
        return typeof rawCode === 'string' ? rawCode : '';
    }
    return '';
}

export function formatFirebaseAuthError( error: unknown ): string {
    const code = extractAuthErrorCode( error );

    switch ( code ) {
        case 'auth/popup-blocked':
            return 'Tu navegador bloqueó la ventana emergente de Google. Intenta de nuevo o abre la app en Chrome o Safari.';
        case 'auth/popup-closed-by-user':
        case 'auth/user-cancelled':
            return 'Cancelaste el inicio de sesión con Google antes de finalizar.';
        case 'auth/unauthorized-domain':
            return 'Este dominio aún no está autorizado en Firebase Authentication.';
        case 'auth/network-request-failed':
            return 'No pudimos conectar con Google. Revisa tu conexión a internet e inténtalo otra vez.';
        case 'auth/web-storage-unsupported':
        case 'auth/operation-not-supported-in-this-environment':
            return 'Tu navegador bloquea cookies o almacenamiento requerido para iniciar sesión. Ábrelo en Chrome o Safari.';
        default:
            return error instanceof Error
                ? error.message
                : 'No se pudo completar el inicio de sesión con Google.';
    }
}

function isMobileBrowser(): boolean {
    if ( typeof window === 'undefined' || typeof navigator === 'undefined' ) {
        return false;
    }

    const uaData = ( navigator as Navigator & { userAgentData?: { mobile?: boolean } } ).userAgentData;
    if ( typeof uaData?.mobile === 'boolean' ) {
        return uaData.mobile;
    }

    const mobileRegex = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i;
    if ( mobileRegex.test( navigator.userAgent ) ) {
        return true;
    }

    return navigator.maxTouchPoints > 1 && Boolean( window.matchMedia?.( '(pointer: coarse)' ).matches );
}

function shouldFallbackToRedirect( error: unknown ): boolean {
    const code = extractAuthErrorCode( error );
    return (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
    );
}

function markRedirectPending(): void {
    if ( typeof window === 'undefined' ) return;
    try {
        window.sessionStorage.setItem( REDIRECT_MARKER_KEY, '1' );
    } catch {
        // Ignore storage errors in strict privacy mode
    }
}

function consumeRedirectPending(): boolean {
    if ( typeof window === 'undefined' ) return false;
    try {
        const hadMarker = window.sessionStorage.getItem( REDIRECT_MARKER_KEY ) === '1';
        window.sessionStorage.removeItem( REDIRECT_MARKER_KEY );
        return hadMarker;
    } catch {
        return false;
    }
}

function toAuthenticatedUser( user: User ): AuthenticatedUser {
    const email = ( user.email ?? '' ).trim().toLowerCase();
    const defaultName = user.isAnonymous
        ? 'Invitado'
        : user.displayName?.trim() || email.split( '@' )[ 0 ] || 'Participante';
    return {
        uid           : user.uid,
        email,
        displayName   : defaultName,
        photoURL      : user.photoURL,
        emailVerified : user.emailVerified,
        isAnonymous   : user.isAnonymous,
    };
}

export class FirebaseAuthService implements IAuthService {
    public async signInWithGoogle(): Promise<AuthenticatedUser | null> {
        if ( isMobileBrowser() ) {
            markRedirectPending();
            try {
                await signInWithRedirect( auth, googleAuthProvider );
                return null;
            } catch ( error ) {
                consumeRedirectPending();
                throw new Error( formatFirebaseAuthError( error ) );
            }
        }

        try {
            const credential = await signInWithPopup( auth, googleAuthProvider );
            return toAuthenticatedUser( credential.user );
        } catch ( error ) {
            if ( shouldFallbackToRedirect( error ) ) {
                markRedirectPending();
                try {
                    await signInWithRedirect( auth, googleAuthProvider );
                    return null;
                } catch ( redirectError ) {
                    consumeRedirectPending();
                    throw new Error( formatFirebaseAuthError( redirectError ) );
                }
            }
            throw new Error( formatFirebaseAuthError( error ) );
        }
    }

    public async resolveRedirectResult(): Promise<AuthenticatedUser | null> {
        const hadPendingMarker = consumeRedirectPending();

        if ( !hadPendingMarker ) {
            try {
                await auth.authStateReady();
                return auth.currentUser ? toAuthenticatedUser( auth.currentUser ) : null;
            } catch {
                return null;
            }
        }

        try {
            const credential = await getRedirectResult( auth );
            await auth.authStateReady();

            if ( credential?.user ) {
                return toAuthenticatedUser( credential.user );
            }
            if ( auth.currentUser ) {
                return toAuthenticatedUser( auth.currentUser );
            }
            throw new Error(
                'No se pudo completar el regreso desde Google en este navegador (posible bloqueo de cookies entre sitios). Prueba abrir GiftMatch en Chrome o Safari.',
            );
        } catch ( error ) {
            throw new Error( formatFirebaseAuthError( error ) );
        }
    }

    public async signInAnonymously(): Promise<AuthenticatedUser> {
        const credential = await firebaseSignInAnonymously( auth );
        return toAuthenticatedUser( credential.user );
    }

    public async signOut(): Promise<void> {
        await firebaseSignOut( auth );
    }

    public async getIdToken(): Promise<string | null> {
        if ( !auth.currentUser ) return null;
        return auth.currentUser.getIdToken();
    }

    public onAuthStateChanged( callback: ( user: AuthenticatedUser | null ) => void ): () => void {
        return firebaseOnAuthStateChanged( auth, ( firebaseUser ) => {
            callback( firebaseUser ? toAuthenticatedUser( firebaseUser ) : null );
        });
    }
}
