import type { Handle } from '@sveltejs/kit/hooks';

export const handle: Handle = async ( { event, resolve } ) => {
	const response = await resolve( event );
	const headers = new Headers( response.headers );

	headers.set( 'X-Content-Type-Options', 'nosniff' );
	headers.set( 'X-Frame-Options', 'DENY' );
	headers.set( 'Referrer-Policy', 'strict-origin-when-cross-origin' );

	if ( event.url.pathname.startsWith( '/api/' ) ) {
		headers.set( 'X-Robots-Tag', 'noindex, nofollow' );
	}

	return new Response( response.body, {
		status     : response.status,
		statusText : response.statusText,
		headers,
	});
};
