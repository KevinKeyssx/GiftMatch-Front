import adapter from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';

/**
 * Prevents SvelteKit's client fetcher bootstrap from crashing in preview iframes
 * where `window.fetch` is defined with a read-only getter.
 */
function safeSvelteKitFetchPlugin(): Plugin {
  return {
    name: 'safe-sveltekit-fetch-override',
    enforce: 'pre',
    transform(code, id) {
      const cleanId = id.split('?')[0].replace(/\\/g, '/');
      if (!cleanId.endsWith('@sveltejs/kit/src/runtime/client/fetcher.js')) {
        return null;
      }

      const patched = code.replace(
        /window\.fetch\s*=\s*(\(input,\s*init\)\s*=>\s*\{[\s\S]*?\n\t\};)/g,
        `(() => {
\t\tconst __skFetch = $1
\t\ttry {
\t\t\tconst __desc = Object.getOwnPropertyDescriptor(window, 'fetch');
\t\t\tif (!__desc || __desc.writable || __desc.set) {
\t\t\t\twindow.fetch = __skFetch;
\t\t\t} else if (__desc.configurable) {
\t\t\t\tObject.defineProperty(window, 'fetch', {
\t\t\t\t\tvalue: __skFetch,
\t\t\t\t\twritable: true,
\t\t\t\t\tconfigurable: true,
\t\t\t\t});
\t\t\t}
\t\t} catch {
\t\t\t// Host iframe exposes window.fetch as a read-only getter; preserve host fetch.
\t\t}
\t})();`,
      );

      return patched === code ? null : { code: patched, map: null };
    },
  };
}

export default defineConfig({
  plugins: [
    safeSvelteKitFetchPlugin(),
    tailwindcss(),
    sveltekit({
      adapter: adapter(),
      preprocess: vitePreprocess(),
    }),
  ],
  optimizeDeps: {
    exclude: ['bits-ui', '@tanstack/svelte-query', 'lucide-svelte'],
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    allowedHosts: true,
    fs: {
      allow: ['.'],
    },
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    // Do not modify—file watching is disabled to prevent flickering during agent edits.
    hmr: process.env.DISABLE_HMR !== 'true',
    // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
});
