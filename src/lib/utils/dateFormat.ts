const SHORT_MONTHS_ES: readonly string[] = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
];

export function formatDateTimeEs( date: Date | null | undefined ): string {
    if ( !date || Number.isNaN( date.getTime() ) ) {
        return '—';
    }
    try {
        return new Intl.DateTimeFormat( 'es-ES', {
            day    : '2-digit',
            month  : 'short',
            year   : 'numeric',
            hour   : '2-digit',
            minute : '2-digit',
        }).format( date );
    } catch {
        return date.toISOString().slice( 0, 16 ).replace( 'T', ' ' );
    }
}

export function formatShortDateEs( date: Date | null | undefined ): string {
    if ( !date || Number.isNaN( date.getTime() ) ) {
        return '—';
    }
    try {
        return new Intl.DateTimeFormat( 'es-ES', {
            day   : '2-digit',
            month : 'short',
            year  : 'numeric',
        }).format( date );
    } catch {
        return date.toISOString().slice( 0, 10 );
    }
}

export function formatIsoDateEs( rawIso: string | null | undefined ): string {
    const trimmed = ( rawIso ?? '' ).trim();
    if ( !trimmed ) {
        return '—';
    }

    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec( trimmed );
    if ( !match ) {
        return trimmed;
    }

    const year = Number( match[ 1 ] );
    const monthIndex = Number( match[ 2 ] ) - 1;
    const day = Number( match[ 3 ] );

    const monthName = SHORT_MONTHS_ES[ monthIndex ];
    if ( !monthName || !Number.isFinite( day ) || day < 1 || day > 31 ) {
        return trimmed;
    }

    return `${day} de ${monthName} ${year}`;
}
