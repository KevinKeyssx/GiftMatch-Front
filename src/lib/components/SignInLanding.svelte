<script lang="ts">
  import { ArrowRight, Gift, KeyRound, Lock, Mail, Moon, Sparkles, Sun } from 'lucide-svelte';
  import Footer from '../layout/Footer.svelte';
  import GoogleIcon from './ui/icons/GoogleIcon.svelte';
  import { SEO_CONFIG } from '#lib/seo/seoConfig.ts';
  import { themeStore } from '#lib/stores/theme.svelte.ts';

  interface Props {
    onJoinByCode : ( code: string ) => Promise<void>;
    joiningCode  : boolean;
    onSignIn     : () => void;
    signingIn    : boolean;
    initialCode? : string;
    error        : string | null;
  }

  let {
    onJoinByCode,
    joiningCode,
    onSignIn,
    signingIn,
    initialCode = '',
    error,
  }: Props = $props();

  let joinCodeInput = $state( '' );
  let localError = $state<string | null>( null );

  $effect( () => {
    if ( initialCode ) {
      joinCodeInput = sanitizeCode( initialCode );
    }
  });

  function sanitizeCode( raw: string ): string {
    return raw.toUpperCase().replace( /[^A-Z0-9]/g, '' ).slice( 0, 6 );
  }

  function handleCodeInput( e: Event & { currentTarget: HTMLInputElement } ): void {
    const clean = sanitizeCode( e.currentTarget.value );
    joinCodeInput = clean;
    e.currentTarget.value = clean;
    localError = null;
  }

  async function handleJoinSubmit( e: SubmitEvent ): Promise<void> {
    e.preventDefault();
    localError = null;
    const clean = sanitizeCode( joinCodeInput );
    if ( clean.length !== 6 ) {
      localError = 'Ingresa los 6 caracteres del código de sala (ej: K8M4P2).';
      return;
    }
    await onJoinByCode( clean );
  }

  let activeError = $derived( localError ?? error );
</script>

<div class="min-h-screen atelier-canvas text-stone-900 dark:text-stone-100 flex flex-col transition-colors">
  <!-- Glass Top Bar -->
  <header class="h-16 border-b border-stone-200/75 dark:border-white/8 bg-[#FAF5EC]/80 dark:bg-[#080A11]/80 backdrop-blur-xl sticky top-0 z-20">
    <div class="max-w-6xl mx-auto h-full px-6 flex items-center justify-between">
      <div class="inline-flex items-center gap-2.5">
        <img
          src="/logo.avif"
          alt="Logo de GiftMatch"
          width="36"
          height="36"
          class="w-9 h-9 object-contain shrink-0"
        />
        <span class="font-display font-semibold text-xl tracking-tight text-stone-900 dark:text-stone-50">
          GiftMatch
        </span>
      </div>

      <div class="flex items-center gap-2.5">
        <button
          type="button"
          onclick={() => themeStore.toggle()}
          class="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-stone-200/90 dark:border-white/10 bg-white/80 dark:bg-slate-900/80 text-stone-700 dark:text-amber-300 hover:border-rose-300 dark:hover:border-amber-400/50 hover:scale-105 active:scale-95 transition-all"
          aria-label={themeStore.isDark ? 'Activar modo claro' : 'Activar modo oscuro'}
          title={themeStore.isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
        >
          {#if themeStore.isDark}
            <Sun class="w-4 h-4" />
          {:else}
            <Moon class="w-4 h-4" />
          {/if}
        </button>

                <button
                    type="button"
                    onclick={onSignIn}
                    disabled={signingIn || joiningCode}
                    aria-label={signingIn ? 'Conectando con Google' : 'Entrar con Google'}
                    title={signingIn ? 'Conectando...' : 'Entrar con Google'}
                    class="inline-flex items-center justify-center gap-2 w-9 h-9 sm:w-auto sm:h-auto sm:px-4 sm:py-2 rounded-xl border border-stone-200/90 dark:border-white/15 bg-white/90 dark:bg-slate-900/90 text-stone-800 dark:text-stone-100 sm:border-0 sm:bg-linear-to-r sm:from-rose-700 sm:via-rose-600 sm:to-amber-600 sm:text-white text-sm font-semibold hover:border-rose-300 dark:hover:border-amber-400/50 transition-all disabled:opacity-60 cursor-pointer shrink-0"
                >
                    <span class="inline-flex items-center justify-center sm:w-5 sm:h-5 sm:rounded-full sm:bg-white sm:shadow-xs shrink-0">
                        <GoogleIcon class="w-4 h-4 sm:w-3.5 sm:h-3.5 {signingIn ? 'animate-pulse' : ''}" aria-hidden="true" />
                    </span>
                    <span class="hidden sm:inline whitespace-nowrap">{signingIn ? 'Conectando...' : 'Entrar con Google'}</span>
                    <ArrowRight class="hidden sm:inline w-4 h-4 shrink-0" />
                </button>
      </div>
    </div>
  </header>

  <!-- Asymmetric Editorial Hero + SEO FAQ Content -->
  <main class="flex-1 flex flex-col justify-center">
    <div class="max-w-6xl mx-auto w-full px-6 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
      <div class="lg:col-span-6 space-y-6">
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 dark:bg-amber-400/10 border border-rose-500/20 dark:border-amber-400/20 text-xs font-semibold text-rose-700 dark:text-amber-300">
          <Sparkles class="w-3.5 h-3.5" />
          <span>Intercambios con misterio, calidez y reserva</span>
        </div>

        <h1 class="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-stone-900 dark:text-stone-50 leading-[1.06]">
          Únete a tu amigo secreto sin crear cuenta o organiza un grupo nuevo.
        </h1>

        <p class="text-base sm:text-lg text-stone-600 dark:text-stone-300 leading-relaxed max-w-xl">
          Si te invitaron a un intercambio, ingresa el código de 6 caracteres para registrar tus deseos y revelar tu sobre lacrado. Si organizas el evento, crea tu sala con Google.
        </p>

        {#if activeError}
          <div
            role="alert"
            class="animate-pop-in p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900/70 text-sm text-red-700 dark:text-red-300"
          >
            {activeError}
          </div>
        {/if}

        <!-- Elevated Guest Join Card -->
        <form
          id="unirse"
          onsubmit={handleJoinSubmit}
          class="atelier-card rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-xs font-semibold text-rose-700 dark:text-amber-300">
              <KeyRound class="w-4 h-4" />
              <span>Acceso directo para invitados</span>
            </div>
            <span class="text-[11px] font-mono text-stone-400 dark:text-stone-500">
              {joinCodeInput.length}/6
            </span>
          </div>

          <div class="flex flex-col sm:flex-row gap-3">
            <div class="flex-1">
              <label for="room-join-code" class="sr-only">Código de sala de 6 caracteres</label>
              <input
                id="room-join-code"
                type="text"
                inputmode="text"
                autocomplete="off"
                autocapitalize="characters"
                maxlength={6}
                value={joinCodeInput}
                oninput={handleCodeInput}
                placeholder="Ej: K8M4P2"
                class="w-full px-4 py-3 rounded-xl border border-stone-300/90 dark:border-white/15 bg-white/90 dark:bg-slate-950/80 text-lg font-mono font-bold tracking-[0.28em] uppercase text-stone-900 dark:text-amber-200 placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-sm focus:border-rose-600 dark:focus:border-amber-400 focus:ring-4 focus:ring-rose-500/15 dark:focus:ring-amber-400/15 focus:outline-none transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={joiningCode || signingIn}
              class="cta-sheen inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-linear-to-r from-rose-700 via-rose-600 to-amber-600 dark:from-rose-600 dark:via-rose-500 dark:to-amber-500 text-white text-sm font-semibold disabled:opacity-60 whitespace-nowrap"
            >
              <span>{joiningCode ? 'Entrando...' : 'Unirse a la sesión'}</span>
              <ArrowRight class="w-4 h-4" />
            </button>
          </div>

          <p class="text-xs text-stone-500 dark:text-stone-400">
            No necesitas contraseña ni cuenta de Google; solo el código compartido por tu organizador.
          </p>
        </form>

        <!-- Secondary Admin CTA -->
        <div class="pt-1 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onclick={onSignIn}
            disabled={signingIn || joiningCode}
            class="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl border border-stone-300/90 dark:border-white/15 bg-white/80 dark:bg-slate-900/75 text-stone-800 dark:text-stone-100 text-sm font-medium hover:border-rose-400 dark:hover:border-amber-400/50 hover:-translate-y-0.5 transition-all disabled:opacity-60"
          >
            <span>{signingIn ? 'Iniciando sesión...' : 'Crear una sesión (Admin con Google)'}</span>
            <ArrowRight class="w-4 h-4 text-rose-700 dark:text-amber-300" />
          </button>
          <span class="text-xs text-stone-500 dark:text-stone-400">
            Cada participante revela únicamente su propio sobre.
          </span>
        </div>

        <!-- Value Pillars -->
        <section
          aria-labelledby="ventajas-heading"
          class="pt-6 border-t border-stone-200/70 dark:border-white/8"
        >
          <h2 id="ventajas-heading" class="sr-only">
            Ventajas principales de GiftMatch
          </h2>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div class="space-y-1.5">
              <div class="w-8 h-8 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-700 dark:text-rose-300">
                <Lock class="w-4 h-4" />
              </div>
              <h3 class="text-sm font-semibold text-stone-900 dark:text-stone-100">Sorteo reservado</h3>
              <p class="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                Exclusiones personalizadas y sin ciclos mutuos de 2 personas.
              </p>
            </div>
            <div class="space-y-1.5">
              <div class="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-700 dark:text-amber-300">
                <Gift class="w-4 h-4" />
              </div>
              <h3 class="text-sm font-semibold text-stone-900 dark:text-stone-100">Buenas y malas ideas</h3>
              <p class="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                Fotos, enlaces de compra y cosas a evitar para acertar seguro.
              </p>
            </div>
            <div class="space-y-1.5">
              <div class="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-700 dark:text-indigo-300">
                <Mail class="w-4 h-4" />
              </div>
              <h3 class="text-sm font-semibold text-stone-900 dark:text-stone-100">Avisos y calendario</h3>
              <p class="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                Correos automáticos y exportación a Google Calendar o .ics.
              </p>
            </div>
          </div>
        </section>
      </div>

      <!-- Framed Hero Visual with Floating Wax-Seal Card -->
      <div class="lg:col-span-6">
        <div class="relative">
          <div class="relative rounded-3xl overflow-hidden border border-stone-200/80 dark:border-white/10 bg-white dark:bg-slate-900 shadow-2xl shadow-rose-950/15 dark:shadow-black/60">
            <img
              src="/src/assets/images/hero_gift_atelier_1796692159524.jpg"
              alt="Sobres sellados y regalos preparados para un intercambio de amigos secretos en GiftMatch"
              width="1376"
              height="768"
              fetchpriority="high"
              class="w-full h-95 sm:h-117.5 object-cover transition-transform duration-700 hover:scale-[1.03]"
            />
            <div
              class="pointer-events-none absolute inset-0 bg-linear-to-t from-stone-950/60 via-stone-950/10 to-transparent"
              aria-hidden="true"
            ></div>
            <div class="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
              <div class="backdrop-blur-md bg-black/45 border border-white/15 rounded-2xl px-4 py-3 text-white">
                <p class="text-[11px] uppercase tracking-widest text-amber-300 font-semibold">
                  Experiencia privada
                </p>
                <p class="font-display text-lg font-semibold mt-0.5">
                  Abre tu sobre cuando el grupo esté listo
                </p>
              </div>
              <div class="animate-float-slow hidden sm:flex wax-seal-medallion w-12 h-12 rounded-full items-center justify-center text-amber-100 shrink-0">
                <Lock class="w-5 h-5" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Visible FAQ Section backing JSON-LD FAQPage -->
    <section
      id="preguntas-frecuentes"
      aria-labelledby="faq-heading"
      class="max-w-6xl mx-auto w-full px-6 pb-14 pt-4"
    >
      <div class="border-t border-stone-200/75 dark:border-white/8 pt-10 space-y-6">
        <div class="max-w-2xl space-y-1.5">
          <h2 id="faq-heading" class="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
            Preguntas frecuentes sobre tu amigo secreto
          </h2>
          <p class="text-sm text-stone-600 dark:text-stone-400">
            Todo lo que necesitas saber para organizar o participar en un intercambio privado con GiftMatch.
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          {#each SEO_CONFIG.faqItems as item ( item.question )}
            <article class="atelier-card rounded-2xl p-5 space-y-2">
              <h3 class="text-sm font-semibold text-stone-900 dark:text-stone-100">
                {item.question}
              </h3>
              <p class="text-xs sm:text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                {item.answer}
              </p>
            </article>
          {/each}
        </div>
      </div>
    </section>
  </main>

    <Footer showLandingLinks={true} />
</div>
