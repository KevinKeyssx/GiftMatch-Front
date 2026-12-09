import type { AuthenticatedUser } from '../../application/ports/IAuthService.ts';
import { getServices } from './services.ts';

class AuthStore {
	public user = $state<AuthenticatedUser | null>( null );
	public authReady = $state<boolean>( false );
	public signingIn = $state<boolean>( false );
	public authError = $state<string | null>( null );

	private unsubscribe: ( () => void ) | null = null;
	private anonymousPending: Promise<AuthenticatedUser> | null = null;

	public get isGoogleAdmin(): boolean {
		return Boolean( this.user && !this.user.isAnonymous && this.user.emailVerified );
	}

	public get isAnonymousGuest(): boolean {
		return Boolean( this.user?.isAnonymous );
	}

	public init(): () => void {
		if ( typeof window === 'undefined' ) {
			return () => {};
		}

		if ( this.unsubscribe ) {
			return this.unsubscribe;
		}

		const services = getServices();
		this.unsubscribe = services.authService.onAuthStateChanged( ( nextUser ) => {
			this.user = nextUser;
			this.authReady = true;
		});

		return () => {
			if ( this.unsubscribe ) {
				this.unsubscribe();
				this.unsubscribe = null;
			}
		};
	}

	public async signIn(): Promise<AuthenticatedUser | null> {
		return this.signInWithGoogle();
	}

	public async signInWithGoogle(): Promise<AuthenticatedUser | null> {
		this.signingIn = true;
		this.authError = null;
		try {
			const signedUser = await getServices().authService.signInWithGoogle();
			this.user = signedUser;
			return signedUser;
		} catch ( error ) {
			this.authError =
				error instanceof Error
					? error.message
					: 'No se pudo completar el inicio de sesión con Google.';
			return null;
		} finally {
			this.signingIn = false;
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
	}
}

export const authStore = new AuthStore();
