import {
	JOIN_CODE_ALPHABET,
	VALIDATION_LIMITS,
} from '../../domain/constants/ValidationConstraints.ts';

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

/**
 * Generates collision-resistant alphanumeric IDs strictly conforming to ^[a-zA-Z0-9_-]+$.
 */
export function generateSafeId( prefix: string, length = 14 ): string {
	const bytes = new Uint8Array( length );
	crypto.getRandomValues( bytes );
	let suffix = '';
	for ( let i = 0; i < length; i += 1 ) {
		suffix += ALPHABET[ bytes[ i ] % ALPHABET.length ];
	}
	return `${prefix}_${suffix}`;
}

/**
 * Generates a 6-character uppercase room code excluding ambiguous characters (0, O, I, 1).
 */
export function generateJoinCode( length: number = VALIDATION_LIMITS.JOIN_CODE_LENGTH ): string {
	const bytes = new Uint8Array( length );
	crypto.getRandomValues( bytes );
	let code = '';
	for ( let i = 0; i < length; i += 1 ) {
		code += JOIN_CODE_ALPHABET[ bytes[ i ] % JOIN_CODE_ALPHABET.length ];
	}
	return code;
}

/**
 * Generates a 4-digit numeric PIN ('0000'..'9999') using unbiased rejection sampling.
 */
export function generateClaimPin(): string {
	const array = new Uint16Array( 1 );
	const maxUnbiased = Math.floor( 0x10000 / 10000 ) * 10000;
	let value = 0;
	do {
		crypto.getRandomValues( array );
		value = array[ 0 ];
	} while ( value >= maxUnbiased );
	return String( value % 10000 ).padStart( VALIDATION_LIMITS.CLAIM_PIN_LENGTH, '0' );
}
