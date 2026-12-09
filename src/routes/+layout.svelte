<script lang="ts">
  import '../index.css';
  import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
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
        networkMode: 'always',
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: 0,
        networkMode: 'always',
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
  {@render children()}
</QueryClientProvider>
