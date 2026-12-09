import {
	onAuthStateChanged as firebaseOnAuthStateChanged,
	signInAnonymously as firebaseSignInAnonymously,
	signInWithPopup,
	signOut as firebaseSignOut,
	type User,
} from 'firebase/auth';
import { type AuthenticatedUser, type IAuthService } from '../../application/ports/IAuthService.ts';
import { auth, googleAuthProvider } from './firebaseClient.ts';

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
	public async signInWithGoogle(): Promise<AuthenticatedUser> {
		const credential = await signInWithPopup( auth, googleAuthProvider );
		return toAuthenticatedUser( credential.user );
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
