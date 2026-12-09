import {
	VALIDATION_LIMITS,
	VALIDATION_PATTERNS,
} from '../../domain/constants/ValidationConstraints.ts';
import { SafeUrl } from '../../domain/value-objects/SafeUrl.ts';

export interface ValidatedEventLogistics {
	readonly eventDate     : string;
	readonly eventTime     : string;
	readonly eventLocation : string;
}

export function validateEventLogistics(
	eventDate: string,
	eventTime: string | undefined,
	eventLocation: string | undefined,
): ValidatedEventLogistics {
	if ( !VALIDATION_PATTERNS.ISO_DATE.test( eventDate ) ) {
		throw new Error( 'Selecciona una fecha válida para el intercambio (AAAA-MM-DD).' );
	}

	const cleanTime = ( eventTime ?? '' ).trim();
	if ( cleanTime.length > 0 && !VALIDATION_PATTERNS.TIME_24H.test( cleanTime ) ) {
		throw new Error( 'Ingresa una hora válida en formato de 24 horas (ej. 19:30).' );
	}

	const rawLocation = ( eventLocation ?? '' ).trim();
	if ( rawLocation.length > VALIDATION_LIMITS.EVENT_LOCATION_MAX ) {
		throw new Error(
			`El lugar o enlace no puede superar ${VALIDATION_LIMITS.EVENT_LOCATION_MAX} caracteres.`,
		);
	}

	let cleanLocation = rawLocation;
	if ( /^https?:\/\//i.test( rawLocation ) ) {
		cleanLocation = SafeUrl.createOptional( rawLocation ).value;
	} else if ( /^(javascript|data|vbscript):/i.test( rawLocation ) ) {
		throw new Error( 'El enlace del lugar no es válido. Usa una dirección o URL https://.' );
	}

	return {
		eventDate,
		eventTime     : cleanTime,
		eventLocation : cleanLocation,
	};
}

export function validateBackgroundImageUrl( rawUrl: string | undefined ): string {
	const clean = ( rawUrl ?? '' ).trim();
	if ( clean.length === 0 ) {
		return '';
	}
	if (
		clean.length > VALIDATION_LIMITS.GIFT_IMAGE_URL_MAX ||
		!VALIDATION_PATTERNS.GIFT_IMAGE_URL.test( clean )
	) {
		throw new Error( 'La imagen de fondo no tiene una ruta de carga válida.' );
	}
	return clean;
}
