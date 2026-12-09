<script lang="ts">
  import { ChevronLeft, ChevronRight, Image as ImageIcon } from 'lucide-svelte';

  interface Props {
    images: readonly string[];
    title: string;
    aspectClass?: string;
    compact?: boolean;
  }

  let { images, title, aspectClass = 'aspect-[16/10]', compact = false }: Props = $props();

  let activeIndex = $state(0);
  let touchStartX = $state<number | null>(null);
  let failedUrls = $state<Record<string, boolean>>({});

  let safeImages = $derived(images.filter((url) => url.trim().length > 0));
  let total = $derived(safeImages.length);

  $effect(() => {
    if (activeIndex >= total && total > 0) {
      activeIndex = 0;
    }
  });

  function goPrev(e: MouseEvent): void {
    e.stopPropagation();
    if (total <= 1) return;
    activeIndex = activeIndex === 0 ? total - 1 : activeIndex - 1;
  }

  function goNext(e: MouseEvent): void {
    e.stopPropagation();
    if (total <= 1) return;
    activeIndex = activeIndex === total - 1 ? 0 : activeIndex + 1;
  }

  function handleTouchStart(e: TouchEvent): void {
    if (total <= 1) return;
    touchStartX = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: TouchEvent): void {
    if (touchStartX === null || total <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX;
    const delta = touchStartX - endX;
    if (Math.abs(delta) > 36) {
      if (delta > 0) {
        activeIndex = activeIndex === total - 1 ? 0 : activeIndex + 1;
      } else {
        activeIndex = activeIndex === 0 ? total - 1 : activeIndex - 1;
      }
    }
    touchStartX = null;
  }

  function markFailed(url: string): void {
    failedUrls = { ...failedUrls, [url]: true };
  }
</script>

{#if total === 0}
  <div
    class="relative w-full {aspectClass} rounded-xl bg-stone-100/90 dark:bg-slate-800/60 border border-stone-200/80 dark:border-slate-700/70 flex flex-col items-center justify-center gap-1.5 text-stone-400 dark:text-stone-500"
  >
    <ImageIcon class={compact ? 'w-5 h-5' : 'w-6 h-6'} />
    {#if !compact}
      <span class="text-[11px] font-medium">Sin fotos de referencia</span>
    {/if}
  </div>
{:else}
  {@const currentUrl = safeImages[Math.min(activeIndex, total - 1)]}
  {@const isBroken = Boolean(failedUrls[currentUrl])}
  <div
    role="region"
    aria-roledescription="carousel"
    aria-label={title}
    class="group relative w-full {aspectClass} rounded-xl overflow-hidden bg-stone-100 dark:bg-slate-800 border border-stone-200/80 dark:border-slate-700/80 select-none"
    ontouchstart={handleTouchStart}
    ontouchend={handleTouchEnd}
  >
    {#if isBroken}
      <div class="w-full h-full flex flex-col items-center justify-center gap-1.5 text-stone-400 dark:text-stone-500">
        <ImageIcon class="w-6 h-6" />
        <span class="text-xs">Imagen no disponible</span>
      </div>
    {:else}
      {#key currentUrl}
        <img
          src={currentUrl}
          alt="{title} — foto {activeIndex + 1} de {total}"
          loading="lazy"
          onerror={() => markFailed(currentUrl)}
          class="w-full h-full object-cover transition-opacity duration-200"
        />
      {/key}
    {/if}

    {#if total > 1}
      <!-- Subtle counter -->
      <span class="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-stone-950/65 backdrop-blur-xs text-[11px] font-mono tabular-nums text-white">
        {activeIndex + 1} / {total}
      </span>

      <!-- Previous / Next controls -->
      <button
        type="button"
        onclick={goPrev}
        aria-label="Imagen anterior"
        class="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-stone-950/60 hover:bg-stone-950/80 text-white flex items-center justify-center transition-all opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
      >
        <ChevronLeft class="w-4 h-4" />
      </button>
      <button
        type="button"
        onclick={goNext}
        aria-label="Imagen siguiente"
        class="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-stone-950/60 hover:bg-stone-950/80 text-white flex items-center justify-center transition-all opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
      >
        <ChevronRight class="w-4 h-4" />
      </button>

      <!-- Indicator bar -->
      <div class="absolute bottom-2 inset-x-0 flex items-center justify-center gap-1.5">
        {#each safeImages as imgUrl, idx (imgUrl + idx)}
          <button
            type="button"
            onclick={(e) => {
              e.stopPropagation();
              activeIndex = idx;
            }}
            aria-label="Ver imagen {idx + 1} de {total}"
            class="h-1.5 rounded-full transition-all {idx === activeIndex
              ? 'w-5 bg-white shadow-xs'
              : 'w-1.5 bg-white/55 hover:bg-white/80'}"
          ></button>
        {/each}
      </div>
    {/if}
  </div>
{/if}
