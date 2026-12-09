<script lang="ts">
    import { Menu, Moon, Plus, Sun } from 'lucide-svelte';
    import Tooltip from '../components/ui/Tooltip.svelte';
    import { themeStore } from '#lib/stores/theme.svelte.ts';

    interface Props {
        onOpenNewSession     : () => void;
        onOpenMobileMenu     : () => void;
        showMobileMenuButton : boolean;
    }

    let { onOpenNewSession, onOpenMobileMenu, showMobileMenuButton }: Props = $props();
</script>

<header class="sticky top-0 z-30 h-16 bg-[#FAF5EC]/80 dark:bg-[#080A11]/80 backdrop-blur-xl border-b border-stone-200/75 dark:border-white/8 transition-colors">
    <div class="h-full w-full px-4 sm:px-6 flex items-center justify-between gap-4">
        <!-- Zone 1: Brand / Navigation anchor -->
        <div class="flex items-center gap-3 min-w-0">
            {#if showMobileMenuButton}
                <button
                    type="button"
                    onclick={onOpenMobileMenu}
                    class="lg:hidden p-2 -ml-2 text-stone-700 dark:text-stone-300 hover:bg-rose-50 dark:hover:bg-slate-800/80 rounded-xl transition-colors"
                    aria-label="Abrir lista de sesiones"
                >
                    <Menu class="w-5 h-5" />
                </button>
            {/if}

            <a
                href="#top"
                onclick={( e ) => e.preventDefault()}
                class="inline-flex items-center gap-2.5 group"
            >
                <img
                    src="/logo.avif"
                    alt="Logo de GiftMatch"
                    class="w-9 h-9 object-contain transition-transform duration-300 group-hover:scale-105 shrink-0"
                />
                <span class="font-display font-semibold text-xl tracking-tight text-stone-900 dark:text-stone-50 whitespace-nowrap">
                    GiftMatch
                </span>
            </a>
        </div>

        <!-- Zone 2: Minimalist spacer -->
        <div class="hidden md:flex items-center gap-6" aria-hidden="true"></div>

        <!-- Zone 3: Primary CTA + Theme switcher -->
        <div class="flex items-center gap-2.5 shrink-0">
            <Tooltip
                text={themeStore.isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                side="bottom"
                align="end"
                focusable={false}
            >
                <button
                    type="button"
                    onclick={() => themeStore.toggle()}
                    class="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-stone-200/90 dark:border-white/10 bg-white/80 dark:bg-slate-900/80 text-stone-700 dark:text-amber-300 hover:border-rose-300 dark:hover:border-amber-400/50 hover:scale-105 active:scale-95 transition-all"
                    aria-label={themeStore.isDark ? 'Activar modo claro' : 'Activar modo oscuro'}
                >
                    {#if themeStore.isDark}
                        <Sun class="w-4 h-4" />
                    {:else}
                        <Moon class="w-4 h-4" />
                    {/if}
                </button>
            </Tooltip>

            <button
                type="button"
                onclick={onOpenNewSession}
                class="cta-sheen hidden md:inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-linear-to-r from-rose-700 via-rose-600 to-amber-600 dark:from-rose-600 dark:via-rose-500 dark:to-amber-500 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
                <Plus class="w-4 h-4" />
                <span>Nueva sesión</span>
            </button>
        </div>
    </div>
</header>
