<script lang="ts">
  import type { PageProps } from './$types';
  import WorkspaceApp from '#lib/components/WorkspaceApp.svelte';
  import { buildStructuredDataJson, SEO_CONFIG } from '#lib/seo/seoConfig.ts';

  let { data }: PageProps = $props();

  let activeSessionTitle = $state<string | null>( null );
  let isPrivateView = $state<boolean>( false );

  let pageTitle = $derived<string>(
    activeSessionTitle
      ? `${activeSessionTitle} — ${SEO_CONFIG.siteName}`
      : SEO_CONFIG.title,
  );

  let robotsContent = $derived<string>(
    data.isInviteUrl || isPrivateView
      ? 'noindex, nofollow'
      : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
  );

  let canonicalUrl = $derived<string>( `${data.siteOrigin}/` );
  let ogImageUrl = $derived<string>( `${data.siteOrigin}/og-image.png` );
  let structuredDataScript = $derived<string>(
    `<script type="application/ld+json">${buildStructuredDataJson( data.siteOrigin )}</` + 'script>',
  );
</script>

<svelte:head>
  <title>{pageTitle}</title>
  <meta name="description" content={SEO_CONFIG.description} />
  <meta name="keywords" content={SEO_CONFIG.keywords} />
  <meta name="robots" content={robotsContent} />
  {#if !data.isInviteUrl && !isPrivateView}
    <link rel="canonical" href={canonicalUrl} />
  {/if}

  <meta property="og:type" content="website" />
  <meta property="og:site_name" content={SEO_CONFIG.siteName} />
  <meta property="og:locale" content={SEO_CONFIG.locale} />
  <meta property="og:url" content={canonicalUrl} />
  <meta property="og:title" content={pageTitle} />
  <meta property="og:description" content={SEO_CONFIG.description} />
  <meta property="og:image" content={ogImageUrl} />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content={SEO_CONFIG.ogImageAlt} />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={pageTitle} />
  <meta name="twitter:description" content={SEO_CONFIG.description} />
  <meta name="twitter:image" content={ogImageUrl} />
  <meta name="twitter:image:alt" content={SEO_CONFIG.ogImageAlt} />

  {#if !data.isInviteUrl && !isPrivateView}
    {@html structuredDataScript}
  {/if}
</svelte:head>

<WorkspaceApp
  initialCode={data.initialCode}
  initialHasSessionHint={data.hasSessionHint}
  onSeoStateChange={( nextState ) => {
    activeSessionTitle = nextState.sessionTitle;
    isPrivateView = nextState.isPrivateView;
  }}
/>
