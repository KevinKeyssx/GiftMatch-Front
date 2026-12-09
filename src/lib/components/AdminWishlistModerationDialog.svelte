<script lang="ts">
    import { createMutation, useQueryClient } from '@tanstack/svelte-query';
    import {
        AlertCircle,
        Ban,
        ExternalLink,
        Gift,
        ShieldAlert,
        Trash2,
        User,
    } from 'lucide-svelte';
    import type { WishlistModerationAction } from '../../application/use-cases/ModerateParticipantWishlistUseCase.ts';
    import type { GiftWishlist } from '../../domain/entities/GiftWishlist.ts';
    import type { ParticipantMembership } from '../../domain/entities/ParticipantMembership.ts';
    import type { SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
    import { Budget } from '../../domain/value-objects/Budget.ts';
    import GiftImageCarousel from './GiftImageCarousel.svelte';
    import Dialog from './ui/Dialog.svelte';
    import { invalidateAllSessionQueries, queryKeys } from '#lib/queries/keys.ts';
    import { getServices } from '#lib/stores/services.ts';

    interface Props {
        open?            : boolean;
        onOpenChange?    : ( nextOpen: boolean ) => void;
        session          : SecretSantaSession;
        adminUid         : string;
        adminEmail       : string;
        myParticipantId  : string | null;
        participant      : ParticipantMembership | null;
        wishlist         : GiftWishlist | null;
    }

    type ConfirmTarget =
        | { readonly kind: 'idea'; readonly id: string }
        | { readonly kind: 'avoid'; readonly index: number }
        | { readonly kind: 'bio' }
        | null;

    let {
        open = $bindable( false ),
        onOpenChange,
        session,
        adminUid,
        adminEmail,
        myParticipantId,
        participant,
        wishlist,
    }: Props = $props();

    const services = getServices();
    const queryClient = useQueryClient();

    let confirmTarget = $state<ConfirmTarget>( null );
    let moderationError = $state<string | null>( null );
    let moderationSuccess = $state<string | null>( null );

    $effect( () => {
        void open;
        void participant?.participantId;
        confirmTarget = null;
        moderationError = null;
        moderationSuccess = null;
    });

    const participantName = $derived<string>(
        wishlist?.props.displayName || participant?.props.memberName || 'Participante',
    );

    const bioText = $derived<string>( ( wishlist?.props.bio ?? '' ).trim() );
    const ideas = $derived( wishlist?.ideas ?? [] );
    const avoidItems = $derived( wishlist?.avoidItems ?? [] );

    const moderateMutation = createMutation( () => ({
        mutationFn : async ( action: WishlistModerationAction ) => {
            if ( !wishlist || !participant ) {
                throw new Error( 'No se encontró la lista del participante.' );
            }
            return {
                action,
                result : await services.moderateParticipantWishlistUseCase.execute({
                    session,
                    adminUid,
                    wishlist,
                    action,
                }),
            };
        },
        onSuccess  : async ( { action } ) => {
            confirmTarget = null;
            moderationError = null;
            if ( action.type === 'remove_idea' ) {
                moderationSuccess = 'Idea de regalo eliminada correctamente.';
            } else if ( action.type === 'remove_avoid_item' ) {
                moderationSuccess = 'Elemento a evitar eliminado.';
            } else {
                moderationSuccess = 'Descripción personal limpiada.';
            }

            await invalidateAllSessionQueries( queryClient, {
                uid           : adminUid,
                email         : adminEmail,
                sessionId     : session.id,
                participantId : myParticipantId,
            });
            if ( participant ) {
                await queryClient.invalidateQueries({
                    queryKey : queryKeys.myWishlist( session.id, participant.participantId ),
                });
            }
        },
        onError    : ( err ) => {
            confirmTarget = null;
            moderationSuccess = null;
            moderationError =
                err instanceof Error ? err.message : 'No se pudo moderar el contenido.';
        },
    }) );

    function formatPrice( amount: number ): string {
        if ( amount <= 0 ) return 'Sin precio definido';
        return Budget.create( amount, session.props.currency ).format();
    }

    function isSafeExternalUrl( url: string ): boolean {
        return /^https?:\/\/[^\s]+$/i.test( url.trim() );
    }

    function handleDialogOpenChange( nextOpen: boolean ): void {
        open = nextOpen;
        onOpenChange?.( nextOpen );
    }
</script>

<Dialog
    bind:open
    onOpenChange={handleDialogOpenChange}
    title="Regalos de {participantName}"
    description="Revisa los deseos, enlaces e imágenes cargadas por este participante. Como administrador puedes eliminar cualquier contenido inapropiado."
    maxWidthClass="max-w-2xl"
    closeDisabled={moderateMutation.isPending}
>
    {#snippet headerIcon()}
        <div class="w-9 h-9 rounded-xl bg-rose-500/12 dark:bg-amber-400/12 border border-rose-500/25 dark:border-amber-400/25 flex items-center justify-center text-rose-700 dark:text-amber-300">
            <ShieldAlert class="w-4.5 h-4.5" />
        </div>
    {/snippet}

    <div class="space-y-5">
        {#if moderationError}
            <div
                role="alert"
                class="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900/70 text-xs text-red-700 dark:text-red-300"
            >
                <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
                <span>{moderationError}</span>
            </div>
        {/if}

        {#if moderationSuccess}
            <div class="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-800 dark:text-emerald-300 font-medium">
                {moderationSuccess}
            </div>
        {/if}

        <!-- Personal Bio -->
        {#if bioText}
            <section class="rounded-2xl bg-stone-50/90 dark:bg-slate-900/75 border border-stone-200/80 dark:border-white/10 p-4 space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2 text-xs font-semibold text-stone-700 dark:text-stone-300">
                        <User class="w-4 h-4 text-rose-700 dark:text-amber-300" />
                        <span>Sobre {participantName}</span>
                    </div>

                    {#if confirmTarget?.kind === 'bio'}
                        <div class="flex items-center gap-1.5">
                            <button
                                type="button"
                                disabled={moderateMutation.isPending}
                                onclick={() => moderateMutation.mutate( { type: 'clear_bio' } )}
                                class="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-semibold hover:bg-red-700 transition-colors disabled:opacity-50 cursor-pointer"
                            >
                                Confirmar
                            </button>
                            <button
                                type="button"
                                disabled={moderateMutation.isPending}
                                onclick={() => {
                                    confirmTarget = null;
                                }}
                                class="px-2 py-1 rounded-lg border border-stone-300 dark:border-white/15 text-[11px] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                                Cancelar
                            </button>
                        </div>
                    {:else}
                        <button
                            type="button"
                            disabled={moderateMutation.isPending}
                            onclick={() => {
                                confirmTarget = { kind: 'bio' };
                            }}
                            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                        >
                            <Trash2 class="w-3.5 h-3.5" />
                            <span>Limpiar bio</span>
                        </button>
                    {/if}
                </div>

                <p class="text-xs sm:text-sm text-stone-700 dark:text-stone-200 whitespace-pre-line leading-relaxed">
                    {bioText}
                </p>
            </section>
        {/if}

        <!-- Requested Gift Ideas -->
        <section class="space-y-3">
            <div class="flex items-center justify-between gap-2">
                <h3 class="text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300 flex items-center gap-1.5">
                    <Gift class="w-3.5 h-3.5 text-rose-700 dark:text-amber-300" />
                    <span>Ideas de regalo ({ideas.length})</span>
                </h3>
            </div>

            {#if ideas.length === 0}
                <div class="rounded-2xl border border-dashed border-stone-300/80 dark:border-white/15 p-6 text-center text-xs text-stone-500 dark:text-stone-400">
                    {participantName} no tiene ideas de regalo registradas en este momento.
                </div>
            {:else}
                <div class="space-y-3">
                    {#each ideas as idea ( idea.id )}
                        {@const isConfirming = confirmTarget?.kind === 'idea' && confirmTarget.id === idea.id}
                        <article class="rounded-2xl border border-stone-200/90 dark:border-white/12 bg-white/85 dark:bg-slate-900/75 p-4 space-y-3">
                            {#if idea.imageUrls.length > 0}
                                <GiftImageCarousel
                                    images={idea.imageUrls}
                                    title={idea.title}
                                    compact={true}
                                />
                            {/if}

                            <div class="flex flex-wrap items-start justify-between gap-3">
                                <div class="min-w-0 flex-1 space-y-1">
                                    <h4 class="font-display text-base font-semibold text-stone-900 dark:text-stone-50 wrap-break-word">
                                        {idea.title}
                                    </h4>
                                    <div class="flex flex-wrap items-center gap-2 text-xs">
                                        <span class="font-mono font-semibold text-rose-700 dark:text-amber-300 tabular-nums">
                                            {formatPrice( idea.estimatedPrice )}
                                        </span>
                                        {#if idea.sizeOrNotes}
                                            <span class="text-stone-400 dark:text-stone-600">·</span>
                                            <span class="text-stone-600 dark:text-stone-300">{idea.sizeOrNotes}</span>
                                        {/if}
                                    </div>
                                </div>

                                <div class="flex items-center gap-2 shrink-0">
                                    {#if isSafeExternalUrl( idea.purchaseUrl )}
                                        <a
                                            href={idea.purchaseUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-slate-800 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-rose-400 dark:hover:border-amber-400/50 transition-colors"
                                        >
                                            <span>Enlace</span>
                                            <ExternalLink class="w-3 h-3" />
                                        </a>
                                    {/if}

                                    {#if isConfirming}
                                        <button
                                            type="button"
                                            disabled={moderateMutation.isPending}
                                            onclick={() => moderateMutation.mutate( { type: 'remove_idea', ideaId: idea.id } )}
                                            class="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors disabled:opacity-50 cursor-pointer"
                                        >
                                            Confirmar
                                        </button>
                                        <button
                                            type="button"
                                            disabled={moderateMutation.isPending}
                                            onclick={() => {
                                                confirmTarget = null;
                                            }}
                                            class="px-2.5 py-1.5 rounded-lg border border-stone-300 dark:border-white/15 text-xs text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-slate-800 cursor-pointer"
                                        >
                                            Cancelar
                                        </button>
                                    {:else}
                                        <button
                                            type="button"
                                            disabled={moderateMutation.isPending}
                                            onclick={() => {
                                                confirmTarget = { kind: 'idea', id: idea.id };
                                            }}
                                            class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/35 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/60 transition-colors cursor-pointer"
                                        >
                                            <Trash2 class="w-3.5 h-3.5" />
                                            <span>Eliminar</span>
                                        </button>
                                    {/if}
                                </div>
                            </div>

                            {#if idea.description}
                                <p class="text-xs text-stone-600 dark:text-stone-300 leading-relaxed whitespace-pre-line">
                                    {idea.description}
                                </p>
                            {/if}
                        </article>
                    {/each}
                </div>
            {/if}
        </section>

        <!-- Avoided Items -->
        {#if avoidItems.length > 0}
            <section class="rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-700/40 p-4 space-y-2.5">
                <div class="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-300">
                    <Ban class="w-4 h-4 shrink-0" />
                    <span>Malas ideas / Cosas a evitar ({avoidItems.length})</span>
                </div>

                <ul class="flex flex-wrap gap-2">
                    {#each avoidItems as avoid, index ( `${index}-${avoid}` )}
                        {@const isConfirmingAvoid = confirmTarget?.kind === 'avoid' && confirmTarget.index === index}
                        <li class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 dark:bg-slate-900/90 border border-amber-300/80 dark:border-amber-600/40 text-xs text-amber-950 dark:text-amber-200">
                            <span>{avoid}</span>
                            {#if isConfirmingAvoid}
                                <button
                                    type="button"
                                    disabled={moderateMutation.isPending}
                                    onclick={() => moderateMutation.mutate( { type: 'remove_avoid_item', index } )}
                                    class="ml-1 px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-semibold hover:bg-red-700 cursor-pointer"
                                >
                                    Quitar
                                </button>
                                <button
                                    type="button"
                                    disabled={moderateMutation.isPending}
                                    onclick={() => {
                                        confirmTarget = null;
                                    }}
                                    class="px-1 text-[10px] text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 cursor-pointer"
                                >
                                    No
                                </button>
                            {:else}
                                <button
                                    type="button"
                                    disabled={moderateMutation.isPending}
                                    onclick={() => {
                                        confirmTarget = { kind: 'avoid', index };
                                    }}
                                    class="text-stone-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                                    aria-label="Eliminar elemento a evitar: {avoid}"
                                    title="Eliminar elemento"
                                >
                                    <Trash2 class="w-3 h-3" />
                                </button>
                            {/if}
                        </li>
                    {/each}
                </ul>
            </section>
        {/if}
    </div>

    {#snippet footer()}
        <button
            type="button"
            disabled={moderateMutation.isPending}
            onclick={() => handleDialogOpenChange( false )}
            class="px-4 py-2 rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-slate-900 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:border-rose-400 dark:hover:border-amber-400/50 transition-colors cursor-pointer"
        >
            Cerrar
        </button>
    {/snippet}
</Dialog>
