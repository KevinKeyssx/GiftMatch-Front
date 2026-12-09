<script lang="ts">
  import { createMutation, useQueryClient } from '@tanstack/svelte-query';
  import { Ban, ExternalLink, EyeOff, Lock, RefreshCw, Sparkles, User } from 'lucide-svelte';
  import { scale } from 'svelte/transition';
  import type { RevealedSecretMatch } from '../../application/use-cases/RevealMyAssignmentUseCase.ts';
  import type {
    SessionStatus,
    SupportedCurrency,
  } from '../../domain/constants/ValidationConstraints.ts';
  import { GiftWishlist } from '../../domain/entities/GiftWishlist.ts';
  import { Budget } from '../../domain/value-objects/Budget.ts';
  import GiftImageCarousel from './GiftImageCarousel.svelte';
  import { queryKeys } from '#lib/queries/keys.ts';
  import { getServices } from '#lib/stores/services.ts';

  interface Props {
    sessionId     : string;
    sessionStatus : SessionStatus;
    participantId : string;
    maxBudget     : number;
    currency      : SupportedCurrency;
    eventDate     : string;
  }

  let { sessionId, sessionStatus, participantId, maxBudget, currency, eventDate }: Props = $props();

  const services = getServices();
  const queryClient = useQueryClient();

  let revealed = $state( false );
  let isUnsealing = $state( false );
  let match = $state<RevealedSecretMatch | null>( null );
  let error = $state<string | null>( null );
  let celebrateKey = $state( 0 );

  const CELEBRATION_PARTICLES = [
    { angle: -75, dist: 64, rot: '-120deg', color: 'bg-rose-500' },
    { angle: -42, dist: 76, rot: '90deg', color: 'bg-amber-400' },
    { angle: -15, dist: 82, rot: '-60deg', color: 'bg-rose-400' },
    { angle: 12, dist: 80, rot: '140deg', color: 'bg-amber-300' },
    { angle: 40, dist: 74, rot: '-150deg', color: 'bg-pink-400' },
    { angle: 72, dist: 66, rot: '110deg', color: 'bg-amber-500' },
    { angle: -110, dist: 54, rot: '80deg', color: 'bg-rose-300' },
    { angle: 108, dist: 56, rot: '-90deg', color: 'bg-yellow-400' },
  ] as const;

  let formattedMaxBudget = $derived( Budget.create( maxBudget, currency ).format() );

  $effect( () => {
    void sessionId;
    void participantId;
    revealed = false;
    isUnsealing = false;
    match = null;
    error = null;
  });

  const revealMutation = createMutation( () => ({
    mutationFn: async ( markRevealed: boolean ) => {
      if ( markRevealed && !revealed ) {
        isUnsealing = true;
        await new Promise( ( resolve ) => setTimeout( resolve, 540 ) );
      }
      const result = await services.revealMyAssignmentUseCase.load(
        sessionId,
        participantId,
        markRevealed,
      );
      if ( !result ) {
        throw new Error( 'Todavía no se encuentra un sobre asignado para tu perfil en esta sesión.' );
      }
      return result;
    },
    onSuccess: ( result, markRevealed ) => {
      match = result;
      revealed = true;
      isUnsealing = false;
      error = null;
      if ( markRevealed ) {
        celebrateKey += 1;
      }
      queryClient.setQueryData( queryKeys.myAssignment( sessionId, participantId ), result );
    },
    onError: ( err ) => {
      isUnsealing = false;
      error = err instanceof Error ? err.message : 'No se pudo abrir tu sobre secreto.';
    },
  }) );
</script>

{#if sessionStatus === 'draft'}
  <div class="atelier-card rounded-3xl p-8 sm:p-10 text-center max-w-2xl mx-auto">
    <div class="wax-seal-medallion w-12 h-12 rounded-full flex items-center justify-center mx-auto text-amber-100 mb-4">
      <Lock class="w-5 h-5" />
    </div>
    <h2 class="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
      El sorteo aún está pendiente
    </h2>
    <p class="text-sm text-stone-600 dark:text-stone-400 mt-2 max-w-md mx-auto leading-relaxed">
      Cuando el administrador ejecute el sorteo secreto, tu sobre lacrado aparecerá aquí. Mientras tanto, completa tu perfil y tus ideas de regalo.
    </p>
  </div>
{:else if !revealed || !match}
  <div class="atelier-invitation max-w-4xl mx-auto rounded-3xl overflow-hidden p-6 sm:p-8 lg:p-10">
    <div class="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
      <!-- Interactive 3D Wax-Sealed Envelope Stage -->
      <div class="md:col-span-5 flex items-center justify-center py-4">
        <button
          type="button"
          onclick={() => revealMutation.mutate( true )}
          disabled={revealMutation.isPending}
          aria-label="Romper sello de lacre y abrir mi sobre secreto"
          class="envelope-stage group relative w-64 h-44 focus:outline-none disabled:cursor-wait"
        >
          <!-- Ambient glow behind envelope -->
          <div
            class="absolute -inset-4 rounded-3xl bg-gradient-to-br from-rose-500/20 via-amber-400/15 to-transparent blur-xl opacity-75 group-hover:opacity-100 transition-opacity"
            aria-hidden="true"
          ></div>

          <!-- Rising parchment letter inside -->
          <div
            class="envelope-letter {isUnsealing ? 'is-rising' : ''} absolute inset-x-4 top-3 bottom-4 rounded-xl bg-[#FFFDF8] dark:bg-amber-50 border border-amber-200/80 shadow-md flex flex-col items-center justify-center p-3 text-center"
            aria-hidden="true"
          >
            <Sparkles class="w-5 h-5 text-rose-600 mb-1" />
            <span class="font-display text-xs font-semibold text-stone-800">
              Asignación Privada
            </span>
          </div>

          <!-- Envelope pocket body -->
          <div class="relative w-full h-full rounded-2xl bg-gradient-to-br from-[#F7E8E8] via-[#FDF5F2] to-[#F3E2D4] dark:from-[#261420] dark:via-[#1B1726] dark:to-[#241B19] border border-rose-300/70 dark:border-amber-400/30 shadow-xl overflow-hidden transition-transform duration-300 group-hover:-translate-y-1">
            <!-- Diagonal pocket folds -->
            <div
              class="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-rose-200/50 to-transparent dark:from-black/35"
              aria-hidden="true"
            ></div>
            <svg
              viewBox="0 0 256 176"
              class="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <path
                d="M0,176 L128,88 L256,176"
                fill="none"
                stroke="currentColor"
                stroke-width="1.2"
                class="text-rose-400/40 dark:text-amber-300/25"
              />
            </svg>

            <!-- Top 3D Flap -->
            <div class="envelope-flap {isUnsealing ? 'is-open' : ''} absolute inset-x-0 top-0 h-24 origin-top">
              <svg viewBox="0 0 256 96" class="w-full h-full drop-shadow-sm" aria-hidden="true">
                <polygon
                  points="0,0 256,0 128,88"
                  class="fill-[#F3DCE0] dark:fill-[#2D1827] stroke-rose-300/80 dark:stroke-amber-400/30"
                  stroke-width="1.5"
                />
              </svg>
            </div>

            <!-- Interactive Wax Seal Medallion -->
            <div
              class="wax-seal-medallion absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full flex items-center justify-center text-amber-100 transition-all duration-300 group-hover:scale-110 {isUnsealing
                ? 'scale-75 opacity-0'
                : 'scale-100 opacity-100'}"
            >
              <Sparkles class="w-5 h-5" />
            </div>
          </div>
        </button>
      </div>

      <div class="md:col-span-7 flex flex-col justify-center space-y-5">
        <div>
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/12 text-rose-700 dark:text-amber-300 border border-rose-500/20 dark:border-amber-400/25">
            <Sparkles class="w-3.5 h-3.5" />
            <span>Asignación confidencial</span>
          </span>
          <h2 class="font-display text-2xl sm:text-3xl font-semibold text-stone-900 dark:text-stone-50 mt-3">
            Tu sobre secreto está sellado y listo
          </h2>
          <p class="text-sm text-stone-600 dark:text-stone-300 mt-2 leading-relaxed">
            Asegúrate de que nadie mire tu pantalla antes de romper el lacre. El presupuesto máximo del intercambio es{' '}
            <span class="font-mono font-semibold text-rose-700 dark:text-amber-300 tabular-nums">
              {formattedMaxBudget}
            </span>.
          </p>
        </div>

        {#if error}
          <div
            role="alert"
            class="animate-pop-in p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900/70 text-sm text-red-700 dark:text-red-300"
          >
            {error}
          </div>
        {/if}

        <div class="pt-1 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onclick={() => revealMutation.mutate( true )}
            disabled={revealMutation.isPending}
            class="cta-sheen inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-gradient-to-r from-rose-700 via-rose-600 to-amber-600 dark:from-rose-600 dark:via-rose-500 dark:to-amber-500 text-white text-sm font-semibold disabled:opacity-60"
          >
            <Sparkles class="w-4 h-4" />
            <span>
              {isUnsealing
                ? 'Rompiendo sello...'
                : revealMutation.isPending
                  ? 'Abriendo sobre...'
                  : 'Abrir mi sobre secreto'}
            </span>
          </button>
          <span class="text-xs text-stone-500 dark:text-stone-400">
            Haz clic en el sello o en el botón.
          </span>
        </div>
      </div>
    </div>
  </div>
{:else}
  {@const recipientWishlist = match.recipientWishlist}
  {@const recipientName = recipientWishlist?.props.displayName || match.assignment.receiverName}
  {@const recipientIdeas = recipientWishlist?.ideas ?? []}
  <div
    in:scale={{ start: 0.94, duration: 360 }}
    class="atelier-card max-w-4xl mx-auto rounded-3xl overflow-hidden border-rose-200/80 dark:border-amber-400/30"
  >
    <!-- Header Banner with Celebration Burst -->
    <div class="atelier-invitation relative px-6 sm:px-8 py-6 border-b border-stone-200/70 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-4 overflow-hidden">
      <div class="relative">
        <p class="text-xs font-semibold uppercase tracking-wider text-rose-700 dark:text-amber-300">
          Tu amigo secreto asignado es
        </p>
        <h2 class="font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-50 mt-1">
          {recipientName}
        </h2>
        {#if celebrateKey > 0}
          <div class="pointer-events-none absolute top-4 left-28" aria-hidden="true">
            {#each CELEBRATION_PARTICLES as p, i ( celebrateKey + '-' + i )}
              {@const rad = ( p.angle * Math.PI ) / 180}
              <span
                style="--dx: {Math.round( Math.cos( rad ) * p.dist )}px; --dy: {Math.round( Math.sin( rad ) * p.dist - 20 )}px; --rot: {p.rot};"
                class="confetti-particle absolute w-2 h-2 rounded-sm {p.color}"
              ></span>
            {/each}
          </div>
        {/if}
      </div>

      <div class="flex items-center gap-2">
        <button
          type="button"
          onclick={() => revealMutation.mutate( false )}
          disabled={revealMutation.isPending}
          class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200/90 dark:border-white/15 bg-white/85 dark:bg-slate-900/80 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-rose-300 dark:hover:border-amber-400/50 transition-colors"
          title="Actualizar ideas de regalo"
        >
          <RefreshCw class="w-3.5 h-3.5 {revealMutation.isPending ? 'animate-spin' : ''}" />
          <span>Actualizar ideas</span>
        </button>
        <button
          type="button"
          onclick={() => {
            revealed = false;
          }}
          class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200/90 dark:border-white/15 bg-white/85 dark:bg-slate-900/80 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-rose-300 dark:hover:border-amber-400/50 transition-colors"
        >
          <EyeOff class="w-3.5 h-3.5" />
          <span>Ocultar</span>
        </button>
      </div>
    </div>

    <!-- Body: Recipient Profile Bio, Gift Ideas & Avoided Items -->
    <div class="p-6 sm:p-8 space-y-6">
      <div class="grid grid-cols-2 gap-4 pb-5 border-b border-stone-200/70 dark:border-white/[0.08] text-sm">
        <div>
          <p class="text-xs text-stone-500 dark:text-stone-400">Presupuesto máximo</p>
          <p class="font-mono font-semibold text-rose-700 dark:text-amber-300 tabular-nums mt-0.5">
            {formattedMaxBudget}
          </p>
        </div>
        <div>
          <p class="text-xs text-stone-500 dark:text-stone-400">Fecha de entrega</p>
          <p class="font-mono font-semibold text-stone-900 dark:text-stone-100 tabular-nums mt-0.5">
            {eventDate}
          </p>
        </div>
      </div>

      {#if recipientWishlist?.bio}
        <div class="rounded-2xl bg-stone-50/90 dark:bg-slate-950/60 border border-stone-200/80 dark:border-white/[0.08] p-4 space-y-1.5">
          <div class="flex items-center gap-2 text-xs font-semibold text-stone-700 dark:text-stone-300">
            <User class="w-3.5 h-3.5 text-rose-700 dark:text-amber-300" />
            <span>Sobre {recipientName}</span>
          </div>
          <p class="text-sm text-stone-700 dark:text-stone-300 leading-relaxed whitespace-pre-line">
            {recipientWishlist.bio}
          </p>
        </div>
      {/if}

      {#if recipientIdeas.length > 0}
        <div class="space-y-4">
          <div class="flex items-center justify-between gap-2">
            <p class="text-xs font-medium text-stone-500 dark:text-stone-400">
              Ideas de regalo sugeridas por {recipientName}
            </p>
            <span class="text-xs font-mono tabular-nums text-stone-500 dark:text-stone-400">
              {recipientIdeas.length} {recipientIdeas.length === 1 ? 'opción' : 'opciones'}
            </span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {#each recipientIdeas as idea, idx ( idea.id )}
              {@const hasSafeUrl = GiftWishlist.isIdeaUrlSafe( idea )}
              <div class="atelier-card atelier-card-hover rounded-2xl p-4 flex flex-col justify-between gap-3">
                <div class="space-y-2.5">
                  {#if idea.imageUrls.length > 0}
                    <GiftImageCarousel
                      images={idea.imageUrls}
                      title={idea.title}
                      aspectClass="aspect-[4/3]"
                      compact={true}
                    />
                  {/if}

                  <div>
                    <p class="text-[11px] font-mono tabular-nums text-stone-400 dark:text-stone-500">
                      Opción #{idx + 1}
                    </p>
                    <h3 class="font-display text-base font-semibold text-stone-900 dark:text-stone-50 mt-0.5 break-words">
                      {idea.title}
                    </h3>
                  </div>

                  {#if idea.description}
                    <p class="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                      {idea.description}
                    </p>
                  {/if}

                  {#if idea.sizeOrNotes}
                    <p class="text-xs text-stone-600 dark:text-stone-400">
                      <span class="font-medium text-stone-700 dark:text-stone-300">
                        Talla / Preferencia:
                      </span>{' '}
                      {idea.sizeOrNotes}
                    </p>
                  {/if}
                </div>

                <div class="pt-2.5 border-t border-stone-200/70 dark:border-white/[0.08] flex items-center justify-between gap-2">
                  {#if idea.estimatedPrice > 0}
                    <span class="font-mono text-sm font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
                      {Budget.create( idea.estimatedPrice, currency ).format()}
                    </span>
                  {:else}
                    <span class="text-xs text-stone-400 dark:text-stone-500">Sin precio ref.</span>
                  {/if}

                  {#if hasSafeUrl}
                    <a
                      href={idea.purchaseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      class="cta-sheen inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-rose-700 via-rose-600 to-amber-600 text-white text-xs font-medium shrink-0"
                    >
                      <span>Comprar</span>
                      <ExternalLink class="w-3.5 h-3.5" />
                    </a>
                  {/if}
                </div>
              </div>
            {/each}
          </div>
        </div>
      {:else}
        <div class="rounded-2xl bg-stone-50/90 dark:bg-slate-950/60 border border-stone-200/80 dark:border-white/[0.08] p-5 flex flex-col sm:flex-row items-center gap-5">
          <img
            src="/src/assets/images/empty_wishlist_stilllife_1796692161230.jpg"
            alt="Cuaderno abierto esperando sugerencias de regalo"
            class="w-24 h-24 rounded-xl object-cover shrink-0 border border-stone-200 dark:border-white/10"
          />
          <div>
            <h3 class="text-sm font-semibold text-stone-900 dark:text-stone-100">
              {recipientName} aún no ha agregado ideas de regalo
            </h3>
            <p class="text-xs text-stone-600 dark:text-stone-400 mt-1 leading-relaxed">
              Cada participante puede editar sus ideas y enlaces de compra en cualquier momento. Pulsa «Actualizar ideas» más adelante para ver sus sugerencias.
            </p>
          </div>
        </div>
      {/if}

      {#if recipientWishlist && recipientWishlist.avoidItems.length > 0}
        <div class="rounded-2xl bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-700/40 p-4 space-y-2.5">
          <div class="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-300">
            <Ban class="w-4 h-4 shrink-0" />
            <span>Malas ideas / Evitar regalar</span>
          </div>
          <ul class="flex flex-wrap gap-2" aria-label="Cosas que prefiere evitar {recipientName}">
            {#each recipientWishlist.avoidItems as avoid ( avoid )}
              <li class="px-3 py-1 rounded-full bg-white/90 dark:bg-slate-900/90 border border-amber-300/80 dark:border-amber-600/40 text-xs font-medium text-amber-950 dark:text-amber-200">
                {avoid}
              </li>
            {/each}
          </ul>
        </div>
      {/if}
    </div>
  </div>
{/if}
