<script lang="ts">
    import GitHubButton from '../components/buttons/GitHubButton.svelte';
    import PoweredButton from '../components/buttons/PoweredButton.svelte';

    interface Props {
        showLandingLinks? : boolean;
    }

    let { showLandingLinks = false }: Props = $props();

    const currentYear: number = new Date().getFullYear();
</script>

<footer class="border-t border-stone-200/75 dark:border-white/8 bg-[#FAF5EC]/80 dark:bg-[#080A11]/85 backdrop-blur-md transition-colors">
    <div class="max-w-5xl mx-auto px-6 py-6 flex flex-col md:flex-row items-center justify-between gap-6">
        <div class="flex-1 flex flex-col items-center justify-center gap-2 text-center">
            <div class="flex flex-wrap items-center justify-center gap-2 text-xs text-stone-800 dark:text-stone-100">
                <img
                    src="/logo.avif"
                    alt="GiftMatch"
                    width="22"
                    height="22"
                    loading="lazy"
                    class="w-5.5 h-5.5 object-contain shrink-0"
                />
                <span class="font-display font-semibold text-sm text-stone-900 dark:text-stone-50">
                    GiftMatch
                </span>
                <span class="text-rose-600/70 dark:text-amber-400/80 font-bold" aria-hidden="true">·</span>
                <span class="font-medium text-stone-700 dark:text-stone-200">
                    Intercambio privado de amigos secretos
                </span>
            </div>

            <div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-stone-700 dark:text-stone-300">
                <p>
                    © {currentYear} GiftMatch · Todos los derechos reservados
                    <!-- · Desarrollado por{' '} -->
                    <!-- <a
                        href="https://kevinkeyssx-profile.vercel.app"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="font-medium text-rose-700 dark:text-amber-300 hover:underline"
                    >
                        KevinKeyssx
                    </a> -->
                </p>

                {#if showLandingLinks}
                    <nav aria-label="Enlaces de la página" class="flex items-center gap-4">
                        <a
                            href="#unirse"
                            class="font-medium text-rose-700 dark:text-amber-300 hover:underline transition-colors"
                        >
                            Unirse con código
                        </a>
                        <a
                            href="#preguntas-frecuentes"
                            class="font-medium text-rose-700 dark:text-amber-300 hover:underline transition-colors"
                        >
                            Preguntas frecuentes
                        </a>
                    </nav>
                {/if}
            </div>
        </div>

        <div class="flex flex-wrap items-center justify-center gap-5 shrink-0">
            <PoweredButton />
            <GitHubButton />
        </div>
    </div>
</footer>
