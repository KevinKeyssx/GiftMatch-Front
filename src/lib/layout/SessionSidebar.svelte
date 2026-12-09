<script lang="ts">
    import { Check, LogOut, Moon, Pencil, Plus, Sun, Trash2, X } from 'lucide-svelte';

    import type { AuthenticatedUser }       from '../../application/ports/IAuthService.ts';
    import type { ParticipantMembership }   from '../../domain/entities/ParticipantMembership.ts';
    import type { SecretSantaSession }      from '../../domain/entities/SecretSantaSession.ts';
    import { Budget }                       from '../../domain/value-objects/Budget.ts';
    import Tooltip                          from '../components/ui/Tooltip.svelte';
    import { themeStore }                   from '#lib/stores/theme.svelte.ts';
    import { formatShortDateEs }            from '#lib/utils/dateFormat.ts';


    interface Props {
        user                : AuthenticatedUser;
        adminSessions       : readonly SecretSantaSession[];
        invitedMemberships  : readonly ParticipantMembership[];
        selectedSessionId   : string | null;
        deletingSessionId   : string | null;
        onSelectSession     : (sessionId: string) => void;
        onOpenCreateModal   : () => void;
        onEditSession       : ( session: SecretSantaSession ) => void;
        onDeleteSession     : ( session: SecretSantaSession ) => Promise<void>;
        onSignOut           : () => void;
        mobileOpen          : boolean;
        onCloseMobile       : () => void;
    }


    let {
        user,
        adminSessions,
        invitedMemberships,
        selectedSessionId,
        deletingSessionId,
        onSelectSession,
        onOpenCreateModal,
        onEditSession,
        onDeleteSession,
        onSignOut,
        mobileOpen,
        onCloseMobile,
    }: Props = $props();


    let confirmingDeleteId = $state<string | null>(null);


    const STATUS_LABEL: Record<string, { text: string; className: string }> = {
        draft       : { text: 'En preparación', className: 'text-amber-700 dark:text-amber-400' },
        drawn       : { text: 'Sorteado',       className: 'text-emerald-700 dark:text-emerald-400' },
        completed   : { text: 'Finalizado',     className: 'text-stone-500 dark:text-stone-400' },
    };


    async function handleConfirmDelete(session: SecretSantaSession): Promise<void> {
        await onDeleteSession(session);
        confirmingDeleteId = null;
    }
</script>

{#snippet sidebarBody()}
    <div class="flex flex-col h-full bg-white/75 dark:bg-[#0B0F1B]/85 backdrop-blur-xl border-r border-stone-200/75 dark:border-white/8 transition-colors">
        <div class="p-4 flex items-center justify-between lg:hidden border-b border-stone-200 dark:border-slate-800">
            <span class="font-display font-semibold text-lg text-stone-900 dark:text-stone-50">
                Mis sesiones
            </span>

            <button
                type="button"
                onclick={onCloseMobile}
                class="p-1.5 rounded-lg text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-slate-800"
                aria-label="Cerrar menú"
            >
                <X class="w-5 h-5" />
            </button>
        </div>

        <div class="flex-1 overflow-y-auto p-4 space-y-6">
            <!-- Mobile Quick Create CTA -->
            <div class="md:hidden">
                <button
                    type="button"
                    onclick={() => {
                        onCloseMobile();
                        onOpenCreateModal();
                    }}
                    class="cta-sheen w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-linear-to-r from-rose-700 via-rose-600 to-amber-600 dark:from-rose-600 dark:via-rose-500 dark:to-amber-500 text-white text-sm font-semibold cursor-pointer"
                >
                    <Plus class="w-4 h-4" />
                    <span>Nueva sesión</span>
                </button>
            </div>

            <!-- Administered sessions -->
            <div>
                <div class="flex items-center justify-between px-2 mb-2">
                    <h2 class="text-xs font-semibold text-stone-500 dark:text-stone-400 tracking-wide">
                        Sesiones que administro
                    </h2>

                    <Tooltip text="Crear nueva sesión" side="right" focusable={false}>
                        <button
                            type="button"
                            onclick={() => {
                                onCloseMobile();
                                onOpenCreateModal();
                            }}
                            class="p-1 rounded-md text-stone-600 dark:text-stone-300 hover:text-rose-700 dark:hover:text-amber-300 hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors"
                            aria-label="Crear nueva sesión"
                        >
                            <Plus class="w-4 h-4" />
                        </button>
                    </Tooltip>
                </div>

                {#if adminSessions.length === 0}
                    <p class="px-2 py-3 text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                        Aún no has creado ninguna sesión. Haz clic en «Nueva sesión» para empezar.
                    </p>
                {:else}
                    <ul class="space-y-1.5">
                        {#each adminSessions as session (session.id)}
                        {@const active = session.id === selectedSessionId}
                        {@const st = STATUS_LABEL[session.status] ?? STATUS_LABEL.draft}
                        {@const budgetText = Budget.create(session.props.maxBudget, session.props.currency).format()}
                        {@const isConfirmingDelete = confirmingDeleteId === session.id}
                        {@const isDeleting = deletingSessionId === session.id}

                        <li>
                            <div
                                class="relative rounded-xl transition-all duration-200 border overflow-hidden {active
                                    ? 'bg-linear-to-br from-rose-50/95 via-white to-amber-50/80 dark:from-rose-950/55 dark:via-slate-900/95 dark:to-amber-950/35 border-rose-300/90 dark:border-amber-400/40 shadow-sm'
                                    : 'border-transparent hover:bg-stone-100/80 dark:hover:bg-white/4'}"
                            >
                                {#if active}
                                    <span class="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-linear-to-b from-rose-600 to-amber-500" aria-hidden="true"></span>
                                {/if}
                                <div class="flex items-start gap-1.5 p-2.5">
                                    <button
                                        type="button"
                                        class="flex-1 min-w-0 text-left px-1 py-0.5 rounded-lg"
                                        onclick={() => {
                                            onSelectSession(session.id);
                                            onCloseMobile();
                                        }}
                                    >
                                        <div class="flex items-center justify-between gap-2">
                                            <span class="text-sm font-semibold truncate {active
                                                ? 'text-rose-950 dark:text-stone-50'
                                                : 'text-stone-800 dark:text-stone-200'}"
                                            >
                                                { session.title }
                                            </span>
                                        </div>

                                        <div class="mt-1 flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 font-mono tabular-nums">
                                            <span>{session.props.eventDate}</span>

                                            <span>·</span>
                                            <span>{budgetText}</span>
                                        </div>

                                        <div class="mt-1 flex items-center justify-between gap-2">
                                            <span class="text-xs font-medium {st.className}">{st.text}</span>
                                            <span class="text-[11px] font-mono tabular-nums text-stone-400 dark:text-stone-500">
                                                Act. {formatShortDateEs(session.props.updatedAt)}
                                            </span>
                                        </div>
                                    </button>

                                    <!-- Icon-only Edit & Delete controls -->
                                    <div class="flex flex-col items-center gap-1 shrink-0 pt-0.5">
                                        {#if isConfirmingDelete}
                                            <div class="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    disabled={isDeleting}
                                                    onclick={() => void handleConfirmDelete( session )}
                                                    class="p-1.5 rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-50"
                                                    title="Confirmar eliminación"
                                                    aria-label="Confirmar eliminación de {session.title}"
                                                >
                                                    <Check class="w-3.5 h-3.5" />
                                                </button>

                                                <button
                                                    type        = "button"
                                                    disabled    = { isDeleting }
                                                    class       = "p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:bg-stone-200/80 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
                                                    title       = "Cancelar eliminación"
                                                    aria-label  = "Cancelar eliminación"
                                                    onclick     = { () => { confirmingDeleteId = null; } }
                                                >
                                                    <X class="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        {:else}
                                            <Tooltip text="Editar sesión" side="right" focusable={false}>
                                                <button
                                                    type="button"
                                                    onclick={() => {
                                                        confirmingDeleteId = null;
                                                        onCloseMobile();
                                                        onEditSession(session);
                                                    }}
                                                    class="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:text-rose-700 dark:hover:text-amber-300 hover:bg-rose-100/70 dark:hover:bg-slate-800 transition-colors"
                                                    aria-label="Editar {session.title}"
                                                >
                                                    <Pencil class="w-3.5 h-3.5" />
                                                </button>
                                            </Tooltip>

                                            <Tooltip text="Eliminar sesión" side="right" focusable={false}>
                                                <button
                                                    type="button"
                                                    onclick={() => { confirmingDeleteId = session.id }}
                                                    class="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                                                    aria-label="Eliminar {session.title}"
                                                >
                                                    <Trash2 class="w-3.5 h-3.5" />
                                                </button>
                                            </Tooltip>
                                        {/if}
                                    </div>
                                </div>
                            </div>
                        </li>
                        {/each}
                    </ul>
                {/if}
            </div>

            <!-- Invited sessions -->
            <div>
                <h2 class="px-2 mb-2 text-xs font-semibold text-stone-500 dark:text-stone-400 tracking-wide">
                    Sesiones donde participo
                </h2>

                {#if invitedMemberships.length === 0}
                    <p class="px-2 py-2 text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                        Cuando alguien te invite con tu correo{' '}
                        <span class="font-mono text-stone-700 dark:text-stone-300">{user.email}</span>, la sesión aparecerá aquí automáticamente.
                    </p>
                {:else}
                    <ul class="space-y-1.5">
                        {#each invitedMemberships as membership (membership.id)}
                        {@const active = membership.sessionId === selectedSessionId}
                        {@const st = STATUS_LABEL[membership.props.sessionStatus] ?? STATUS_LABEL.draft}
                        {@const budgetText = Budget.create(
                            membership.props.maxBudget,
                            membership.props.currency,
                        ).format()}

                        <li>
                            <button
                                type="button"
                                onclick={() => {
                                    onSelectSession(membership.sessionId);
                                    onCloseMobile();
                                }}
                                class="w-full text-left px-3 py-2.5 rounded-xl transition-all border {active
                                    ? 'bg-linear-to-br from-rose-50 via-white to-amber-50/70 dark:from-rose-950/50 dark:via-slate-900 dark:to-amber-950/30 border-rose-300/80 dark:border-amber-500/40 shadow-xs'
                                    : 'border-transparent hover:bg-stone-100/80 dark:hover:bg-slate-800/70'}"
                                >
                                    <div
                                        class="text-sm font-semibold truncate {active
                                        ? 'text-rose-950 dark:text-stone-50'
                                        : 'text-stone-800 dark:text-stone-200'}"
                                    >
                                        {membership.props.sessionTitle}
                                    </div>

                                    <div class="mt-1 flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 font-mono tabular-nums">
                                        <span>{membership.props.eventDate}</span>

                                        <span>·</span>

                                        <span>{budgetText}</span>
                                    </div>

                                    <div class="mt-1 text-xs font-medium {st.className}">{st.text}</div>
                                </button>
                            </li>
                        {/each}
                    </ul>
                {/if}
            </div>
        </div>

        <!-- Footer: Theme Switcher + Authenticated profile & Sign out -->
        <div class="p-4 border-t border-stone-200/80 dark:border-slate-800/90 space-y-3">
            <button
                type="button"
                onclick={() => themeStore.toggle()}
                class="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700/80 bg-stone-50/80 dark:bg-slate-900 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-rose-300 dark:hover:border-amber-400/50 transition-colors"
            >
                <span class="inline-flex items-center gap-2">
                    {#if themeStore.isDark}
                        <Sun class="w-3.5 h-3.5 text-amber-400" />
                        <span>Cambiar a modo claro</span>
                    {:else}
                        <Moon class="w-3.5 h-3.5 text-rose-600" />
                        <span>Cambiar a modo oscuro</span>
                    {/if}
                </span>

                <span class="font-mono text-[11px] text-stone-400 dark:text-stone-400">

                { themeStore.isDark ? 'Oscuro' : 'Claro' }
                </span>
            </button>

            <div class="flex items-center justify-between gap-3 pt-1">
                <div class="flex items-center gap-2.5 min-w-0">
                    <span class="w-8 h-8 rounded-full bg-linear-to-br from-rose-600 to-amber-500 text-white text-xs font-semibold flex items-center justify-center shrink-0 shadow-xs">
                        {user.displayName.slice(0, 1).toUpperCase()}
                    </span>
                    <div class="min-w-0">
                        <p class="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                            { user.displayName }
                        </p>

                        <p class="text-[11px] text-stone-500 dark:text-stone-400 truncate">{user.email}</p>
                    </div>
                </div>

                <button
                    type="button"
                    onclick={onSignOut}
                    class="p-2 rounded-lg text-stone-500 dark:text-stone-400 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors shrink-0"
                    title="Cerrar sesión"
                    aria-label="Cerrar sesión"
                >
                    <LogOut class="w-4 h-4" />
                </button>
            </div>
        </div>
    </div>
{/snippet}

    <!-- Desktop fixed-width sidebar -->
<aside class="hidden lg:block w-72 shrink-0 h-[calc(100vh-4rem)] sticky top-16">
    {@render sidebarBody()}
</aside>

<!-- Mobile drawer -->
{#if mobileOpen}
    <div class="fixed inset-0 z-40 lg:hidden flex">
        <div
            class="fixed inset-0 bg-stone-950/50 backdrop-blur-xs"
            role="presentation"
            onclick={onCloseMobile}
        ></div>

        <div class="relative z-10 w-80 max-w-[88vw] h-full shadow-2xl">
            {@render sidebarBody()}
        </div>
    </div>
{/if}
