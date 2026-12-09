import type { RequestHandler } from './$types';
import { resolveSiteOrigin } from '#lib/seo/seoConfig.ts';

export const GET: RequestHandler = ( { url } ) => {
	const origin = resolveSiteOrigin( url.origin, process.env.PUBLIC_SITE_URL );

	const body = [
		'User-agent: *',
		'Allow: /',
		'Disallow: /api/',
		'',
		`Sitemap: ${origin}/sitemap.xml`,
		'',
	].join( '\n' );

	return new Response( body, {
		headers : {
			'Content-Type'  : 'text/plain; charset=utf-8',
			'Cache-Control' : 'public, max-age=3600',
		},
	});
};
