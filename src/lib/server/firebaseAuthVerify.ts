import 'dotenv/config';

export interface VerifiedFirebaseUser {
	readonly uid           : string;
	readonly email         : string | null;
	readonly emailVerified : boolean;
	readonly isAnonymous   : boolean;
}

interface IdentityToolkitUserRecord {
	localId?       : string;
	email?         : string;
	emailVerified? : boolean;
	providerUserInfo?: Array<{ providerId?: string }>;
}

interface IdentityToolkitLookupResponse {
	users?: IdentityToolkitUserRecord[];
}

function getFirebaseApiKey(): string {
	return (
		process.env.VITE_FIREBASE_API_KEY?.trim() ||
		import.meta.env.VITE_FIREBASE_API_KEY?.trim() ||
		''
	);
}

function extractBearerToken( authHeader: string | null ): string | null {
	if ( !authHeader || !authHeader.startsWith( 'Bearer ' ) ) {
		return null;
	}
	const token = authHeader.slice( 'Bearer '.length ).trim();
	return token || null;
}

export async function verifyFirebaseAccountToken(
	idToken: string,
): Promise<VerifiedFirebaseUser | null> {
	const apiKey = getFirebaseApiKey();
	if ( !apiKey || !idToken || idToken.length > 4096 ) return null;
	try {
		const endpoint = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent( apiKey )}`;
		const response = await fetch( endpoint, {
			method  : 'POST',
			headers : { 'Content-Type': 'application/json' },
			body    : JSON.stringify({ idToken }),
		});
		if ( !response.ok ) return null;
		const data = ( await response.json() ) as IdentityToolkitLookupResponse;
		const user = data.users?.[ 0 ];
		if ( !user?.localId ) {
			return null;
		}
		const cleanEmail = user.email?.trim().toLowerCase() ?? null;
		const isAnonymous = !cleanEmail && ( !user.providerUserInfo || user.providerUserInfo.length === 0 );
		return {
			uid           : user.localId,
			email         : cleanEmail,
			emailVerified : Boolean( user.emailVerified ),
			isAnonymous,
		};
	} catch {
		return null;
	}
}

export async function verifyFirebaseIdToken(
	idToken: string,
): Promise<VerifiedFirebaseUser | null> {
	const user = await verifyFirebaseAccountToken( idToken );
	if ( !user || !user.email || !user.emailVerified ) {
		return null;
	}
	return user;
}

export async function verifyBearerHeader(
	authHeader: string | null,
): Promise<VerifiedFirebaseUser | null> {
	const token = extractBearerToken( authHeader );
	if ( !token ) return null;
	return verifyFirebaseIdToken( token );
}

export async function verifyAnyFirebaseBearerHeader(
	authHeader: string | null,
): Promise<VerifiedFirebaseUser | null> {
	const token = extractBearerToken( authHeader );
	if ( !token ) return null;
	return verifyFirebaseAccountToken( token );
}
