import { doc, getDocFromServer } from 'firebase/firestore';
import {
	app,
	auth,
	db,
	googleAuthProvider,
	signInAnonymously,
} from '#lib/firebase.ts';

let connectionTested = false;

export async function testConnection(): Promise<void> {
	if ( typeof window === 'undefined' || connectionTested ) return;
	connectionTested = true;
	try {
		await getDocFromServer( doc( db, 'test', 'connection' ) );
	} catch ( error ) {
		if ( error instanceof Error && error.message.includes( 'the client is offline' ) ) {
			console.error( 'Please check your Firebase configuration.' );
		}
	}
}

if ( typeof window !== 'undefined' ) {
	void testConnection();
}

export { app, auth, db, googleAuthProvider, signInAnonymously };
