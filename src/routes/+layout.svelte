<script lang="ts">
  import '../index.css';
  import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
  import { Tooltip } from 'bits-ui';
  import { onMount } from 'svelte';
  import type { Snippet } from 'svelte';
  import { authStore } from '#lib/stores/auth.svelte.ts';
  import { themeStore } from '#lib/stores/theme.svelte.ts';

  interface Props {
    children: Snippet;
  }

  let { children }: Props = $props();

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 30,
        gcTime: 1000 * 60 * 5,
        retry: 1,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: 0,
      },
    },
  });

  onMount(() => {
    themeStore.init();
    const unsubscribeAuth = authStore.init();
    return () => {
      unsubscribeAuth();
    };
  });
</script>

<QueryClientProvider client={queryClient}>
  <Tooltip.Provider delayDuration={200} skipDelayDuration={250}>
    {@render children()}
  </Tooltip.Provider>
</QueryClientProvider>
