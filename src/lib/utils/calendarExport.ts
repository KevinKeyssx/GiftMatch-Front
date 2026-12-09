import { SafeUrl } from '../../domain/value-objects/SafeUrl.ts';

export interface CalendarEventParams {
	readonly title         : string;
	readonly description   : string;
	readonly eventDate     : string; // YYYY-MM-DD
	readonly eventTime     : string; // HH:mm or ''
	readonly eventLocation : string;
}

function escapeIcsText( raw: string ): string {
	return raw
		.replace( /\\/g, '\\\\' )
		.replace( /\r?\n/g, '\\n' )
		.replace( /,/g, '\\,' )
		.replace( /;/g, '\\;' );
}

function addDaysIso( isoDate: string, days: number ): string {
	const [ y, m, d ] = isoDate.split( '-' ).map( Number );
	const dt = new Date( Date.UTC( y, ( m || 1 ) - 1, ( d || 1 ) + days ) );
	return dt.toISOString().slice( 0, 10 );
}

function formatGoogleDateParts( eventDate: string, eventTime: string ): { start: string; end: string } {
	const compactDate = eventDate.replace( /-/g, '' );
	if ( !eventTime ) {
		const nextDay = addDaysIso( eventDate, 1 ).replace( /-/g, '' );
		return { start: compactDate, end: nextDay };
	}

	const [ hh, mm ] = eventTime.split( ':' ).map( Number );
	const startDateTime = `${compactDate}T${String( hh || 0 ).padStart( 2, '0' )}${String( mm || 0 ).padStart( 2, '0' )}00`;
	const endHour = ( ( hh || 0 ) + 2 ) % 24;
	const endDay = ( hh || 0 ) + 2 >= 24 ? addDaysIso( eventDate, 1 ).replace( /-/g, '' ) : compactDate;
	const endDateTime = `${endDay}T${String( endHour ).padStart( 2, '0' )}${String( mm || 0 ).padStart( 2, '0' )}00`;

	return { start: startDateTime, end: endDateTime };
}

export function buildGoogleCalendarUrl( params: CalendarEventParams ): string {
	const { start, end } = formatGoogleDateParts( params.eventDate, params.eventTime );
	const query = new URLSearchParams({
		action   : 'TEMPLATE',
		text     : `GiftMatch: ${params.title}`,
		dates    : `${start}/${end}`,
		details  : params.description || 'Intercambio de amigos secretos en GiftMatch.',
		location : params.eventLocation || '',
	});
	return `https://calendar.google.com/calendar/render?${query.toString()}`;
}

export function buildIcsContent( params: CalendarEventParams ): string {
	const { start, end } = formatGoogleDateParts( params.eventDate, params.eventTime );
	const isAllDay = !params.eventTime;
	const dtStartLine = isAllDay ? `DTSTART;VALUE=DATE:${start}` : `DTSTART:${start}`;
	const dtEndLine = isAllDay ? `DTEND;VALUE=DATE:${end}` : `DTEND:${end}`;
	const stamp = new Date().toISOString().replace( /[-:]/g, '' ).replace( /\.\d{3}Z$/, 'Z' );
	const uid = `${start}-${Math.random().toString( 36 ).slice( 2, 10 )}@sobresecreto`;

	const lines = [
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		'PRODID:-//GiftMatch//SobreSecreto//ES',
		'CALSCALE:GREGORIAN',
		'BEGIN:VEVENT',
		`UID:${uid}`,
		`DTSTAMP:${stamp}`,
		dtStartLine,
		dtEndLine,
		`SUMMARY:${escapeIcsText( `GiftMatch: ${params.title}` )}`,
		`DESCRIPTION:${escapeIcsText( params.description || 'Intercambio de amigos secretos.' )}`,
		params.eventLocation ? `LOCATION:${escapeIcsText( params.eventLocation )}` : '',
		'END:VEVENT',
		'END:VCALENDAR',
	].filter( Boolean );

	return lines.join( '\r\n' );
}

export function downloadIcsEvent( params: CalendarEventParams ): void {
	if ( typeof window === 'undefined' ) return;
	const content = buildIcsContent( params );
	const blob = new Blob( [ content ], { type: 'text/calendar;charset=utf-8' } );
	const url = URL.createObjectURL( blob );
	const link = document.createElement( 'a' );
	link.href = url;
	link.download = `sobre-secreto-${params.eventDate}.ics`;
	document.body.appendChild( link );
	link.click();
	document.body.removeChild( link );
	URL.revokeObjectURL( url );
}

export function isLocationUrl( rawLocation: string ): boolean {
	return SafeUrl.isSafeForRender( rawLocation );
}
