import type { PageServerLoad } from './$types';
import { resolveSiteOrigin } from '#lib/seo/seoConfig.ts';
import { SESSION_HINT_KEY } from '#lib/stores/auth.svelte.ts';

export interface HomePageLoadData {
    siteOrigin     : string;
    initialCode    : string;
    isInviteUrl    : boolean;
    hasSessionHint : boolean;
}

export const load: PageServerLoad = ( { url, cookies } ): HomePageLoadData => {
    const siteOrigin = resolveSiteOrigin( url.origin, process.env.PUBLIC_SITE_URL );
    const initialCode = ( url.searchParams.get( 'code' ) ?? '' ).trim().toUpperCase();
    const hasSessionHint = cookies.get( SESSION_HINT_KEY ) === '1';

    return {
        siteOrigin,
        initialCode,
        isInviteUrl : Boolean( initialCode ),
        hasSessionHint,
    };
};
