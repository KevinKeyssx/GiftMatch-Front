import type { AuthenticatedUser } from '../../application/ports/IAuthService.ts';
import { getServices } from './services.ts';

export const SESSION_HINT_KEY: string = 'giftmatch_session_hint';

function readBrowserSessionHint(): boolean {
    if ( typeof window === 'undefined' ) return false;
    try {
        return (
            window.localStorage.getItem( SESSION_HINT_KEY ) === '1' ||
            document.cookie.split( ';' ).some( ( part ) => part.trim() === `${SESSION_HINT_KEY}=1` )
        );
    } catch {
        return false;
    }
}

function writeSessionHint( active: boolean ): void {
    if ( typeof window === 'undefined' ) return;
    try {
        if ( active ) {
            window.localStorage.setItem( SESSION_HINT_KEY, '1' );
            document.cookie = `${SESSION_HINT_KEY}=1; path=/; max-age=2592000; SameSite=Lax`;
        } else {
            window.localStorage.removeItem( SESSION_HINT_KEY );
            document.cookie = `${SESSION_HINT_KEY}=; path=/; max-age=0; SameSite=Lax`;
        }
    } catch {
        // Ignore storage errors in strict privacy mode
    }
}

class AuthStore {
    public user = $state<AuthenticatedUser | null>( null );
    public authReady = $state<boolean>( false );
    public signingIn = $state<boolean>( false );
    public authError = $state<string | null>( null );
    public hasSessionHint = $state<boolean>( readBrowserSessionHint() );

    private unsubscribe: ( () => void ) | null = null;
    private anonymousPending: Promise<AuthenticatedUser> | null = null;
    private redirectResolved = false;

    public get isGoogleAdmin(): boolean {
        return Boolean( this.user && !this.user.isAnonymous && this.user.emailVerified );
    }

    public get isAnonymousGuest(): boolean {
        return Boolean( this.user?.isAnonymous );
    }

    private syncSessionHint( nextUser: AuthenticatedUser | null ): void {
        const isPersistentGoogleUser = Boolean(
            nextUser && !nextUser.isAnonymous && nextUser.emailVerified,
        );
        this.hasSessionHint = isPersistentGoogleUser;
        writeSessionHint( isPersistentGoogleUser );
    }

    public init(): () => void {
        if ( typeof window === 'undefined' ) {
            return () => {};
        }

        if ( this.unsubscribe ) {
            return this.unsubscribe;
        }

        this.hasSessionHint = readBrowserSessionHint();
        const services = getServices();

        void this.initializeAuthSession( services.authService.resolveRedirectResult.bind( services.authService ) );

        this.unsubscribe = services.authService.onAuthStateChanged( ( nextUser ) => {
            this.user = nextUser;
            if ( this.redirectResolved ) {
                this.syncSessionHint( nextUser );
                this.authReady = true;
            }
        });

        return () => {
            if ( this.unsubscribe ) {
                this.unsubscribe();
                this.unsubscribe = null;
            }
        };
    }

    private async initializeAuthSession(
        resolveRedirect: () => Promise<AuthenticatedUser | null>,
    ): Promise<void> {
        try {
            const redirectUser = await resolveRedirect();
            if ( redirectUser ) {
                this.user = redirectUser;
            }
        } catch ( error ) {
            this.authError =
                error instanceof Error
                    ? error.message
                    : 'No se pudo completar el inicio de sesión con Google.';
        } finally {
            this.redirectResolved = true;
            this.syncSessionHint( this.user );
            this.authReady = true;
        }
    }

    public async signIn(): Promise<AuthenticatedUser | null> {
        return this.signInWithGoogle();
    }

    public async signInWithGoogle(): Promise<AuthenticatedUser | null> {
        this.signingIn = true;
        this.authError = null;
        try {
            const signedUser = await getServices().authService.signInWithGoogle();
            if ( signedUser ) {
                this.user = signedUser;
                this.syncSessionHint( signedUser );
                this.signingIn = false;
                return signedUser;
            }

            // Mobile/fallback uses signInWithRedirect; clear busy state if navigation is aborted
            if ( typeof window !== 'undefined' ) {
                window.setTimeout( () => {
                    this.signingIn = false;
                }, 4000 );
            }
            return null;
        } catch ( error ) {
            this.authError =
                error instanceof Error
                    ? error.message
                    : 'No se pudo completar el inicio de sesión con Google.';
            this.signingIn = false;
            return null;
        }
    }

    public async ensureGuestSession(): Promise<AuthenticatedUser> {
        if ( this.user ) {
            return this.user;
        }
        if ( this.anonymousPending ) {
            return this.anonymousPending;
        }

        this.authError = null;
        this.anonymousPending = getServices()
            .authService.signInAnonymously()
            .then( ( anonUser ) => {
                this.user = anonUser;
                return anonUser;
            })
            .finally( () => {
                this.anonymousPending = null;
            });

        return this.anonymousPending;
    }

    public async signOut(): Promise<void> {
        this.authError = null;
        await getServices().authService.signOut();
        this.user = null;
        this.syncSessionHint( null );
    }
}

export const authStore = new AuthStore();
