<script lang="ts">
  import { createMutation, useQueryClient } from '@tanstack/svelte-query';
  import confetti from 'canvas-confetti';
  import { Ban, ExternalLink, EyeOff, Lock, RefreshCw, User } from 'lucide-svelte';
  import { cubicOut } from 'svelte/easing';
  import { fade, fly, scale } from 'svelte/transition';
  import type { RevealedSecretMatch } from '../../application/use-cases/RevealMyAssignmentUseCase.ts';
  import type {
    SessionStatus,
    SupportedCurrency,
  } from '../../domain/constants/ValidationConstraints.ts';
  import { GiftWishlist } from '../../domain/entities/GiftWishlist.ts';
  import { Budget } from '../../domain/value-objects/Budget.ts';
  import GiftImageCarousel from './GiftImageCarousel.svelte';
  import LogoCover from './ui/LogoCover.svelte';
  import { queryKeys } from '#lib/queries/keys.ts';
  import { getServices } from '#lib/stores/services.ts';
  import { formatIsoDateEs } from '#lib/utils/dateFormat.ts';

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
  let confettiTimeouts: ReturnType<typeof setTimeout>[] = [];

  const CONFETTI_COLORS = [ '#E11D48', '#F59E0B', '#FDE68A', '#FB7185', '#FFFFFF' ];

  let formattedMaxBudget = $derived( Budget.create( maxBudget, currency ).format() );

  function clearConfetti(): void {
    for ( const timer of confettiTimeouts ) {
      clearTimeout( timer );
    }
    confettiTimeouts = [];
    if ( typeof window !== 'undefined' ) {
      confetti.reset();
    }
  }

  function launchConfettiBurst(): void {
    if ( typeof window === 'undefined' ) return;
    clearConfetti();

    confetti({
      particleCount           : 55,
      spread                  : 72,
      startVelocity           : 42,
      scalar                  : 1.05,
      ticks                   : 220,
      origin                  : { x: 0.5, y: 0.56 },
      colors                  : CONFETTI_COLORS,
      disableForReducedMotion : true,
      zIndex                  : 90,
    });

    const sideTimer = setTimeout( () => {
      confetti({
        particleCount           : 38,
        angle                   : 58,
        spread                  : 58,
        startVelocity           : 48,
        ticks                   : 230,
        origin                  : { x: 0.14, y: 0.68 },
        colors                  : CONFETTI_COLORS,
        disableForReducedMotion : true,
        zIndex                  : 90,
      });
      confetti({
        particleCount           : 38,
        angle                   : 122,
        spread                  : 58,
        startVelocity           : 48,
        ticks                   : 230,
        origin                  : { x: 0.86, y: 0.68 },
        colors                  : CONFETTI_COLORS,
        disableForReducedMotion : true,
        zIndex                  : 90,
      });
    }, 140 );

    const shimmerTimer = setTimeout( () => {
      confetti({
        particleCount           : 28,
        spread                  : 105,
        startVelocity           : 26,
        scalar                  : 0.85,
        ticks                   : 190,
        origin                  : { x: 0.5, y: 0.42 },
        colors                  : CONFETTI_COLORS,
        shapes                  : [ 'circle', 'square' ],
        disableForReducedMotion : true,
        zIndex                  : 90,
      });
    }, 280 );

    confettiTimeouts.push( sideTimer, shimmerTimer );
  }

  $effect( () => {
    void sessionId;
    void participantId;
    clearConfetti();
    revealed = false;
    isUnsealing = false;
    match = null;
    error = null;
    return () => {
      clearConfetti();
    };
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
        launchConfettiBurst();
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
      <!-- Interactive 3D Wax-Sealed Envelope Card inside LogoCover -->
      <div class="md:col-span-5 flex items-center justify-center py-4">
        <LogoCover
          as="button"
          tier="DEFAULT"
          width="17rem"
          height="11.5rem"
          padding="0"
          class="group"
          disabled={revealMutation.isPending}
          onclick={() => revealMutation.mutate( true )}
          ariaLabel="Romper el sello de lacre y revelar mi amigo secreto"
        >
          <div class="envelope-stage relative w-full h-full flex-1 pointer-events-none select-none overflow-hidden rounded-[inherit]">
            <!-- Subtle warm golden interior glow revealed as the flap opens -->
            <div
              class="absolute inset-x-6 top-2 h-24 rounded-full bg-radial from-amber-300/35 via-rose-400/15 to-transparent blur-xl transition-opacity duration-500 z-20 pointer-events-none {isUnsealing
                ? 'opacity-100'
                : 'opacity-0'}"
              aria-hidden="true"
            ></div>

            <!-- Envelope Body -->
            <div class="relative z-10 w-full h-full bg-linear-to-br from-[#F7E8E8]/95 via-[#FDF5F2]/90 to-[#F3E2D4]/95 dark:from-[#261420]/90 dark:via-[#1B1726]/85 dark:to-[#241B19]/90 overflow-hidden">
              <!-- Bottom fold shading -->
              <div
                class="absolute inset-x-0 bottom-0 h-28 bg-linear-to-t from-rose-200/50 to-transparent dark:from-black/40"
                aria-hidden="true"
              ></div>

              <!-- Envelope diagonal pocket lines -->
              <svg
                viewBox="0 0 272 184"
                preserveAspectRatio="none"
                class="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <path
                  d="M0,184 L136,92 L272,184"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.35"
                  class="text-rose-400/45 dark:text-amber-300/35"
                />
                <path
                  d="M0,0 L136,92 L272,0"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.1"
                  class="text-rose-400/25 dark:text-amber-300/20"
                />
              </svg>

              <!-- Top 3D Envelope Flap -->
              <div class="envelope-flap {isUnsealing ? 'is-open' : ''} relative z-20 w-full h-[56%] origin-top">
                <svg
                  viewBox="0 0 272 103"
                  preserveAspectRatio="none"
                  class="w-full h-full drop-shadow-sm"
                  aria-hidden="true"
                >
                  <polygon
                    points="0,0 272,0 136,96"
                    class="fill-[#F3DCE0] dark:fill-[#2D1827] stroke-rose-400/60 dark:stroke-amber-400/35"
                    stroke-width="1.5"
                  />
                </svg>
              </div>

              <!-- Center Seal Medallion with Clear App Logo -->
              <div
                class="absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full bg-[#150c1f] border-2 border-amber-300/85 ring-4 ring-rose-500/25 shadow-[0_6px_22px_rgba(0,0,0,0.45),0_0_24px_rgba(251,191,36,0.35)] flex items-center justify-center transition-all duration-300 group-hover:scale-110 {isUnsealing
                  ? 'scale-75 opacity-0'
                  : 'scale-100 opacity-100'}"
              >
                <div class="absolute inset-1 rounded-full bg-radial from-amber-300/20 via-transparent to-transparent pointer-events-none" aria-hidden="true"></div>
                <img
                  src="/logo.avif"
                  alt="GiftMatch"
                  class="relative w-10 h-10 object-contain drop-shadow-[0_2px_8px_rgba(251,191,36,0.45)]"
                />
              </div>
            </div>
          </div>
        </LogoCover>
      </div>

      <div class="md:col-span-7 flex flex-col justify-center space-y-5">
        <div>
          <span class="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/12 text-rose-700 dark:text-amber-300 border border-rose-500/20 dark:border-amber-400/25">
            <img
              src="/logo.avif"
              alt=""
              class="w-4 h-4 object-contain"
            />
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

        <div class="pt-1 flex items-center gap-2.5 text-xs font-medium text-rose-700 dark:text-amber-300/90">
          <span class="inline-flex h-2 w-2 rounded-full bg-rose-500 dark:bg-amber-400 animate-pulse" aria-hidden="true"></span>
          <span>
            {isUnsealing
              ? 'Rompiendo el sello...'
              : revealMutation.isPending
                ? 'Abriendo tu sobre secreto...'
                : 'Haz clic en la carta para revelar a tu amigo secreto'}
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
    in:scale={{ start: 0.93, duration: 380, easing: cubicOut }}
    class="max-w-4xl mx-auto"
  >
    <LogoCover
      as="div"
      tier="GOLD"
      width="100%"
      height="auto"
      padding="0"
      disableTilt={true}
      ariaLabel="Amigo secreto revelado: {recipientName}"
    >
      <!-- Header Banner with Staggered Reveal -->
      <div class="atelier-invitation relative px-6 sm:px-8 py-6 border-b border-stone-200/70 dark:border-white/8 flex flex-wrap items-center justify-between gap-4 overflow-hidden">
        <div class="relative space-y-1.5">
          <div
            in:fly={{ y: 8, duration: 320, delay: 90, easing: cubicOut }}
            class="flex items-center gap-2"
          >
            <img
              src="/logo.avif"
              alt=""
              class="w-4 h-4 object-contain"
            />
            <p class="text-xs font-semibold uppercase tracking-wider text-rose-700 dark:text-amber-300">
              Tu amigo secreto asignado es
            </p>
          </div>
          <h2 class="animate-match-reveal font-display text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-50">
            {recipientName}
          </h2>
          <div
            in:scale={{ start: 0.4, duration: 420, delay: 240, easing: cubicOut }}
            class="h-0.5 w-20 rounded-full bg-linear-to-r from-rose-600 via-amber-400 to-transparent origin-left"
            aria-hidden="true"
          ></div>
        </div>

        <div
          in:fade={{ duration: 280, delay: 240 }}
          class="flex items-center gap-2"
        >
          <button
            type="button"
            onclick={() => revealMutation.mutate( false )}
            disabled={revealMutation.isPending}
            class="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200/90 dark:border-white/15 bg-white/85 dark:bg-slate-900/80 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-rose-300 dark:hover:border-amber-400/50 transition-colors"
            title="Actualizar ideas de regalo"
          >
            <RefreshCw class="w-3.5 h-3.5 {revealMutation.isPending ? 'animate-spin' : ''}" />
            <span>Actualizar ideas</span>
          </button>
          <button
            type="button"
            onclick={() => {
              clearConfetti();
              revealed = false;
            }}
            class="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200/90 dark:border-white/15 bg-white/85 dark:bg-slate-900/80 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-rose-300 dark:hover:border-amber-400/50 transition-colors"
          >
            <EyeOff class="w-3.5 h-3.5" />
            <span>Ocultar</span>
          </button>
        </div>
      </div>

    <!-- Body: Recipient Profile Bio, Gift Ideas & Avoided Items -->
    <div class="p-6 sm:p-8 space-y-6">
      <div
        in:fly={{ y: 12, duration: 340, delay: 240, easing: cubicOut }}
        class="grid grid-cols-2 gap-4 pb-5 border-b border-stone-200/70 dark:border-white/8 text-sm"
      >
        <div>
          <p class="text-xs text-stone-500 dark:text-stone-400">Presupuesto máximo</p>
          <p class="font-mono font-semibold text-rose-700 dark:text-amber-300 tabular-nums mt-0.5">
            {formattedMaxBudget}
          </p>
        </div>
        <div>
          <p class="text-xs text-stone-500 dark:text-stone-400">Fecha de entrega</p>
          <p class="font-semibold text-stone-900 dark:text-stone-100 tabular-nums mt-0.5">
            {formatIsoDateEs( eventDate )}
          </p>
        </div>
      </div>

      {#if recipientWishlist?.bio}
        <div
          in:fly={{ y: 14, duration: 360, delay: 310, easing: cubicOut }}
          class="rounded-2xl bg-stone-50/90 dark:bg-slate-950/60 border border-stone-200/80 dark:border-white/8 p-4 space-y-1.5"
        >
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
          <div
            in:fly={{ y: 10, duration: 320, delay: 340, easing: cubicOut }}
            class="flex items-center justify-between gap-2"
          >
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
              <div
                in:fly={{ y: 16, duration: 380, delay: 370 + Math.min( idx * 75, 450 ), easing: cubicOut }}
                class="atelier-card atelier-card-hover rounded-2xl p-4 flex flex-col justify-between gap-3"
              >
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
                    <h3 class="font-display text-base font-semibold text-stone-900 dark:text-stone-50 mt-0.5 wrap-break-word">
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

                <div class="pt-2.5 border-t border-stone-200/70 dark:border-white/8 flex items-center justify-between gap-2">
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
                      class="cta-sheen inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-linear-to-r from-rose-700 via-rose-600 to-amber-600 text-white text-xs font-medium shrink-0"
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
        <div
          in:fly={{ y: 14, duration: 360, delay: 340, easing: cubicOut }}
          class="rounded-2xl bg-stone-50/90 dark:bg-slate-950/60 border border-stone-200/80 dark:border-white/8 p-5 flex flex-col sm:flex-row items-center gap-5"
        >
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
        <div
          in:fly={{ y: 14, duration: 360, delay: 460, easing: cubicOut }}
          class="rounded-2xl bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-700/40 p-4 space-y-2.5"
        >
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
    </LogoCover>
  </div>
{/if}
