import type { PageServerLoad } from './$types';
import { resolveSiteOrigin } from '#lib/seo/seoConfig.ts';

export interface HomePageLoadData {
	siteOrigin  : string;
	initialCode : string;
	isInviteUrl : boolean;
}

export const load: PageServerLoad = ( { url } ): HomePageLoadData => {
	const siteOrigin = resolveSiteOrigin( url.origin, process.env.PUBLIC_SITE_URL );
	const initialCode = ( url.searchParams.get( 'code' ) ?? '' ).trim().toUpperCase();

	return {
		siteOrigin,
		initialCode,
		isInviteUrl : Boolean( initialCode ),
	};
};
