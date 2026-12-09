<script lang="ts">
  import { Calendar, CalendarPlus, Check, Clock, Copy, ExternalLink, MapPin } from 'lucide-svelte';
  import {
    buildGoogleCalendarUrl,
    downloadIcsEvent,
    isLocationUrl,
  } from '#lib/utils/calendarExport.ts';
  import { formatIsoDateEs } from '#lib/utils/dateFormat.ts';

  interface Props {
    title         : string;
    description   : string;
    eventDate     : string;
    eventTime     : string;
    eventLocation : string;
    daysUntil     : number;
  }

  let { title, description, eventDate, eventTime, eventLocation, daysUntil }: Props = $props();

  let copiedLocation = $state( false );

  let hasLocationUrl = $derived( isLocationUrl( eventLocation ) );
  let googleCalendarHref = $derived(
    buildGoogleCalendarUrl({
      title,
      description,
      eventDate,
      eventTime,
      eventLocation,
    }),
  );

  let countdownLabel = $derived(
    daysUntil > 1
      ? `Faltan ${daysUntil} días`
      : daysUntil === 1
        ? 'Es mañana'
        : daysUntil === 0
          ? '¡Es hoy!'
          : 'Evento realizado',
  );

  async function handleCopyLocation(): Promise<void> {
    if ( !eventLocation || typeof navigator === 'undefined' ) return;
    try {
      await navigator.clipboard.writeText( eventLocation );
      copiedLocation = true;
      setTimeout( () => {
        copiedLocation = false;
      }, 2200 );
    } catch {
      copiedLocation = false;
    }
  }

  function handleDownloadIcs(): void {
    downloadIcsEvent({
      title,
      description,
      eventDate,
      eventTime,
      eventLocation,
    });
  }
</script>

<section
  aria-label="Logística y calendario del intercambio"
  class="atelier-card rounded-2xl p-4 sm:p-5"
>
  <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
      <!-- Date & Countdown -->
      <div class="flex items-center gap-3.5">
        <div class="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-700 dark:text-rose-300 shrink-0">
          <Calendar class="w-4 h-4" />
        </div>
        <div class="min-w-0">
          <p class="text-[11px] font-medium text-stone-500 dark:text-stone-400">
            Fecha del intercambio
          </p>
          <div class="flex flex-wrap items-center gap-2 mt-0.5">
            <span class="text-sm font-semibold tabular-nums text-stone-900 dark:text-stone-50">
              {formatIsoDateEs( eventDate )}
            </span>
            <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-700 dark:text-amber-300 border border-rose-500/20 dark:border-amber-400/20">
              {countdownLabel}
            </span>
          </div>
        </div>
      </div>

      <!-- Time -->
      <div class="flex items-center gap-3.5">
        <div class="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-700 dark:text-amber-300 shrink-0">
          <Clock class="w-4 h-4" />
        </div>
        <div class="min-w-0">
          <p class="text-[11px] font-medium text-stone-500 dark:text-stone-400">
            Hora del encuentro
          </p>
          <p class="text-sm font-semibold font-mono tabular-nums text-stone-900 dark:text-stone-50 mt-0.5">
            {eventTime ? `${eventTime} hrs` : 'Por confirmar'}
          </p>
        </div>
      </div>

      <!-- Location -->
      <div class="flex items-center gap-3.5">
        <div class="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-700 dark:text-indigo-300 shrink-0">
          <MapPin class="w-4 h-4" />
        </div>
        <div class="min-w-0 flex-1">
          <p class="text-[11px] font-medium text-stone-500 dark:text-stone-400">
            Lugar o enlace
          </p>
          {#if eventLocation}
            <div class="mt-0.5 flex flex-wrap items-center gap-2">
              {#if hasLocationUrl}
                <a
                  href={eventLocation}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-1 text-sm font-semibold text-rose-700 dark:text-amber-300 hover:underline truncate max-w-full"
                >
                  <span class="truncate">Abrir ubicación</span>
                  <ExternalLink class="w-3.5 h-3.5 shrink-0" />
                </a>
              {:else}
                <p class="text-sm font-medium text-stone-900 dark:text-stone-100 break-words">
                  {eventLocation}
                </p>
              {/if}

              <button
                type="button"
                onclick={() => void handleCopyLocation()}
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-stone-200 dark:border-white/10 bg-white/80 dark:bg-slate-950/70 text-[11px] font-medium text-stone-600 dark:text-stone-300 hover:border-rose-300 dark:hover:border-amber-400/50 transition-colors"
                aria-label="Copiar lugar del intercambio"
              >
                {#if copiedLocation}
                  <Check class="w-3 h-3 text-emerald-500 animate-pop-in" />
                  <span class="text-emerald-700 dark:text-emerald-300">Copiado</span>
                {:else}
                  <Copy class="w-3 h-3" />
                  <span>Copiar</span>
                {/if}
              </button>
            </div>
          {:else}
            <p class="text-sm text-stone-500 dark:text-stone-400 mt-0.5">Por definir</p>
          {/if}
        </div>
      </div>
    </div>

    <!-- Calendar actions -->
    <div class="flex flex-wrap items-center gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-stone-200/70 dark:border-white/[0.08]">
      <a
        href={googleCalendarHref}
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200/90 dark:border-white/10 bg-white/80 dark:bg-slate-950/60 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-rose-300 dark:hover:border-amber-400/50 hover:-translate-y-0.5 transition-all"
      >
        <CalendarPlus class="w-3.5 h-3.5 text-rose-700 dark:text-amber-300" />
        <span>Google Calendar</span>
      </a>

      <button
        type="button"
        onclick={handleDownloadIcs}
        class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200/90 dark:border-white/10 bg-stone-50/80 dark:bg-slate-950/80 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-rose-300 dark:hover:border-amber-400/50 hover:-translate-y-0.5 transition-all"
      >
        <span>Descargar .ics</span>
      </button>
    </div>
  </div>
</section>
