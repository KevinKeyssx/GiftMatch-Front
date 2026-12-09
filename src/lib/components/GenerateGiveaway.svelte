<script lang="ts">
    import { createMutation, useQueryClient } from '@tanstack/svelte-query';
    import {
        AlertCircle,
        ArrowRight,
        Ban,
        Eye,
        EyeOff,
        RefreshCw,
        Send,
        ShieldCheck,
        Shuffle,
        Users,
        X,
    } from 'lucide-svelte';
    import { fly } from 'svelte/transition';
    import type { GiftWishlist } from '../../domain/entities/GiftWishlist.ts';
    import type { ParticipantMembership } from '../../domain/entities/ParticipantMembership.ts';
    import type { DrawExclusion, SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
    import type { DrawPairing } from '../../domain/services/SecretSantaDrawService.ts';
    import { Budget } from '../../domain/value-objects/Budget.ts';
    import Dialog from './ui/Dialog.svelte';
    import Select, { type SelectOption } from './ui/Select.svelte';
    import Tooltip from './ui/Tooltip.svelte';
    import { invalidateAllSessionQueries } from '#lib/queries/keys.ts';
    import { getServices } from '#lib/stores/services.ts';

    interface Props {
        open?           : boolean;
        session         : SecretSantaSession;
        adminUid        : string;
        adminEmail      : string;
        myParticipantId : string | null;
        participants    : readonly ParticipantMembership[];
        wishlists       : readonly GiftWishlist[];
        onDrawSuccess?  : ( message: string ) => void;
    }

    let {
        open = $bindable( false ),
        session,
        adminUid,
        adminEmail,
        myParticipantId,
        participants,
        wishlists,
        onDrawSuccess,
    }: Props = $props();

    const services = getServices();
    const queryClient = useQueryClient();

    let exclusionGiverId = $state( '' );
    let exclusionReceiverId = $state( '' );
    let mutualExclusion = $state( true );

    let proposedPairings = $state<DrawPairing[] | null>( null );
    let previewRevealed = $state( false );
    let sendResultEmails = $state( true );
    let error = $state<string | null>( null );

    $effect( () => {
        if ( !open ) return;
        void session.id;
        error = null;
        previewRevealed = myParticipantId === null;
    });

    // Clear stale in-memory proposal if session, participants, or exclusions change
    $effect( () => {
        void session.id;
        void participants.length;
        void session.exclusions.length;
        proposedPairings = null;
    });

    let participantNameById = $derived(
        new Map( participants.map( ( p ) => [ p.participantId, p.props.memberName ] ) ),
    );
    let giverSelectOptions = $derived<SelectOption[]>(
        participants.map( ( p ) => ({
            value : p.participantId,
            label : p.props.memberName,
        }) ),
    );
    let receiverSelectOptions = $derived<SelectOption[]>(
        participants
            .filter( ( p ) => p.participantId !== exclusionGiverId )
            .map( ( p ) => ({
                value : p.participantId,
                label : p.props.memberName,
            }) ),
    );
    let formattedBudget = $derived(
        Budget.create( session.props.maxBudget, session.props.currency ).format(),
    );
    let canDraw = $derived( session.status === 'draft' && participants.length >= 3 );
    let missingParticipants = $derived( Math.max( 0, 3 - participants.length ) );

    const updateExclusionsMutation = createMutation( () => ({
        mutationFn: async ( nextExclusions: readonly DrawExclusion[] ) => {
            return services.updateSessionExclusionsUseCase.execute({
                session,
                adminUid,
                participants,
                exclusions : nextExclusions,
            });
        },
        onSuccess: async () => {
            error = null;
            await invalidateAllSessionQueries( queryClient, {
                uid           : adminUid,
                email         : adminEmail,
                sessionId     : session.id,
                participantId : myParticipantId,
            });
        },
        onError: ( err ) => {
            error = err instanceof Error ? err.message : 'No se pudo actualizar la regla de exclusión.';
        },
    }) );

    const executeDrawMutation = createMutation( () => ({
        mutationFn: async () => {
            const roomUrl =
                typeof window !== 'undefined' && session.joinCode
                    ? `${window.location.origin}/?code=${session.joinCode}`
                    : '';
            return services.executeSecretDrawUseCase.execute({
                session,
                participants,
                wishlists,
                precomputedPairings : proposedPairings ?? undefined,
                adminUid,
                sendResultEmails,
                roomUrl,
            });
        },
        onSuccess: async ( result ) => {
            proposedPairings = null;
            error = null;
            const emailDetail = result.emailResult?.infoMessage
                ? ` ${result.emailResult.infoMessage}`
                : '';
            const message = `Sorteo confirmado para ${result.totalPaired} participantes.${emailDetail}`;

            await invalidateAllSessionQueries( queryClient, {
                uid           : adminUid,
                email         : adminEmail,
                sessionId     : session.id,
                participantId : myParticipantId,
            });

            open = false;
            onDrawSuccess?.( message );
        },
        onError: ( err ) => {
            error = err instanceof Error ? err.message : 'No se pudo ejecutar el sorteo.';
        },
    }) );

    function handleAddExclusion( e: SubmitEvent ): void {
        e.preventDefault();
        error = null;
        if ( !exclusionGiverId || !exclusionReceiverId ) {
            error = 'Selecciona quién regala y a quién deseas excluir.';
            return;
        }
        if ( exclusionGiverId === exclusionReceiverId ) {
            error = 'Un participante ya tiene prohibido regalarse a sí mismo automáticamente.';
            return;
        }

        const nextRules: DrawExclusion[] = [
            ...session.exclusions,
            {
                giverParticipantId    : exclusionGiverId,
                receiverParticipantId : exclusionReceiverId,
            },
        ];
        if ( mutualExclusion ) {
            nextRules.push({
                giverParticipantId    : exclusionReceiverId,
                receiverParticipantId : exclusionGiverId,
            });
        }

        exclusionGiverId = '';
        exclusionReceiverId = '';
        updateExclusionsMutation.mutate( nextRules );
    }

    function handleRemoveExclusion( ruleToRemove: DrawExclusion ): void {
        error = null;
        const nextRules = session.exclusions.filter(
            ( r ) =>
                !(
                    r.giverParticipantId === ruleToRemove.giverParticipantId &&
                    r.receiverParticipantId === ruleToRemove.receiverParticipantId
                ),
        );
        updateExclusionsMutation.mutate( nextRules );
    }

    function handleGenerateProposal(): void {
        error = null;
        try {
            const proposal = services.previewSecretDrawUseCase.execute({
                session,
                participants,
                adminUid,
            });
            proposedPairings = proposal;
            previewRevealed = myParticipantId === null;
        } catch ( err ) {
            proposedPairings = null;
            error = err instanceof Error ? err.message : 'No se pudo generar una propuesta válida.';
        }
    }

    function handleDialogOpenChange( nextOpen: boolean ): void {
        if ( !nextOpen ) {
            proposedPairings = null;
            error = null;
        }
    }
</script>

<Dialog
    bind:open
    onOpenChange={handleDialogOpenChange}
    title="Sorteo aleatorio de amigos secretos"
    description="Configura reglas de exclusión, revisa los detalles del intercambio y genera una propuesta antes de confirmar."
    maxWidthClass="max-w-2xl"
    closeDisabled={executeDrawMutation.isPending}
>
    {#snippet headerIcon()}
        <div class="w-9 h-9 rounded-xl bg-rose-500/12 dark:bg-amber-400/15 border border-rose-500/20 dark:border-amber-400/25 flex items-center justify-center">
            <ShieldCheck class="w-5 h-5 text-rose-700 dark:text-amber-300" />
        </div>
    {/snippet}

    {#if error}
        <div
            role="alert"
            class="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/70 text-sm text-red-700 dark:text-red-300"
        >
            <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
        </div>
    {/if}

    <!-- Complete Draw Information & Current Group Summary -->
    <section class="atelier-invitation rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div class="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/85 dark:bg-slate-950/75 border border-stone-200/80 dark:border-white/15 text-stone-800 dark:text-stone-200">
                <Users class="w-3.5 h-3.5 text-rose-700 dark:text-amber-300" />
                <span>{participants.length} participante(s)</span>
            </span>
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/85 dark:bg-slate-950/75 border border-stone-200/80 dark:border-white/15 text-stone-800 dark:text-stone-200">
                <Ban class="w-3.5 h-3.5 text-rose-700 dark:text-amber-300" />
                <span>{session.exclusions.length} exclusión(es)</span>
            </span>
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/85 dark:bg-slate-950/75 border border-stone-200/80 dark:border-white/15 text-rose-700 dark:text-amber-300 font-semibold">
                Máx. {formattedBudget}
            </span>
        </div>

        <div class="text-xs sm:text-sm text-stone-700 dark:text-stone-300 space-y-1.5 leading-relaxed">
            <p>
                Genera primero una propuesta en vista previa respetando tus exclusiones personalizadas y evitando ciclos mutuos de 2 personas (quien te regala no será a quien le regalas).
            </p>
            <p class="text-xs text-stone-600 dark:text-stone-400">
                Podrás re-emparejar cuantas veces quieras antes de confirmar y enviar el resultado por correo.
            </p>
        </div>

        {#if !canDraw}
            <div class="rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-300/80 dark:border-amber-500/35 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
                {#if participants.length < 2}
                    Agrega al menos <strong>2 participantes</strong> para crear exclusiones y mínimo <strong>3 participantes</strong> para habilitar el sorteo (faltan {missingParticipants}).
                {:else}
                    Ya puedes configurar exclusiones, pero falta <strong>{missingParticipants} participante</strong> más para alcanzar el mínimo de 3 y habilitar el sorteo.
                {/if}
            </div>
        {/if}
    </section>

    <!-- Custom Exclusions Section -->
    {#if session.canAddParticipants}
        <section
            aria-label="Reglas de exclusión del sorteo"
            class="rounded-2xl border border-stone-200/90 dark:border-white/10 bg-stone-50/70 dark:bg-slate-950/55 p-4 sm:p-5 space-y-4"
        >
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                    <Ban class="w-4 h-4 text-rose-700 dark:text-amber-400" />
                    <h3 class="text-sm font-semibold text-stone-900 dark:text-stone-100">
                        Exclusiones personalizadas («No puede regalar a»)
                    </h3>
                </div>
                <span class="text-xs text-stone-500 dark:text-stone-400">
                    {session.exclusions.length} regla(s) activa(s)
                </span>
            </div>

            {#if participants.length < 2}
                <p class="text-xs text-stone-500 dark:text-stone-400">
                    Necesitas al menos 2 participantes en la sesión para definir restricciones de emparejamiento.
                </p>
            {:else}
                <form onsubmit={handleAddExclusion} class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div class="sm:col-span-4">
                        <label
                            for="dialog-exclusion-giver"
                            class="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1"
                        >
                            Quién regala
                        </label>
                        <Select
                            id="dialog-exclusion-giver"
                            ariaLabel="Quién regala"
                            bind:value={exclusionGiverId}
                            options={giverSelectOptions}
                            placeholder="Selecciona..."
                        />
                    </div>

                    <div class="sm:col-span-4">
                        <label
                            for="dialog-exclusion-receiver"
                            class="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1"
                        >
                            No puede regalar a
                        </label>
                        <Select
                            id="dialog-exclusion-receiver"
                            ariaLabel="No puede regalar a"
                            bind:value={exclusionReceiverId}
                            options={receiverSelectOptions}
                            placeholder="Selecciona..."
                        />
                    </div>

                    <div class="sm:col-span-4 flex flex-wrap items-center justify-between gap-2">
                        <label class="inline-flex items-center gap-2 text-xs text-stone-700 dark:text-stone-300 cursor-pointer py-2">
                            <input
                                type="checkbox"
                                bind:checked={mutualExclusion}
                                class="rounded border-stone-300 dark:border-slate-600 accent-rose-700"
                            />
                            <span>Mutua</span>
                        </label>

                        <button
                            type="submit"
                            disabled={updateExclusionsMutation.isPending}
                            class="px-3.5 py-2 rounded-xl border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-stone-800 dark:text-stone-100 hover:border-rose-400 dark:hover:border-amber-400/50 transition-colors disabled:opacity-50 cursor-pointer"
                        >
                            Agregar regla
                        </button>
                    </div>
                </form>

                {#if session.exclusions.length > 0}
                    <ul class="flex flex-wrap gap-2 pt-1" aria-label="Lista de exclusiones activas">
                        {#each session.exclusions as rule ( `${rule.giverParticipantId}-${rule.receiverParticipantId}` )}
                            {@const giverLabel = participantNameById.get( rule.giverParticipantId ) ?? 'Participante'}
                            {@const receiverLabel = participantNameById.get( rule.receiverParticipantId ) ?? 'Participante'}
                            <li class="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 text-xs font-medium text-rose-900 dark:text-rose-200">
                                <span>{giverLabel}</span>
                                <span class="text-rose-500">✕→</span>
                                <span>{receiverLabel}</span>
                                <Tooltip text="Quitar regla" side="top" focusable={false}>
                                    <button
                                        type="button"
                                        disabled={updateExclusionsMutation.isPending}
                                        onclick={() => handleRemoveExclusion( rule )}
                                        class="min-w-6 min-h-6 inline-flex items-center justify-center rounded-full hover:bg-rose-200/70 dark:hover:bg-rose-900/60 transition-colors cursor-pointer"
                                        aria-label="Eliminar exclusión de {giverLabel} a {receiverLabel}"
                                    >
                                        <X class="w-3 h-3" />
                                    </button>
                                </Tooltip>
                            </li>
                        {/each}
                    </ul>
                {/if}
            {/if}
        </section>
    {/if}

    <!-- Step 2 Preview Panel (inside the Dialog) -->
    {#if session.status === 'draft' && proposedPairings}
        <div
            in:fly={{ y: 8, duration: 220 }}
            class="rounded-2xl bg-white dark:bg-slate-900/95 border border-rose-200 dark:border-amber-500/40 p-4 sm:p-5 space-y-4 shadow-sm"
        >
            <div class="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h3 class="font-display text-base font-semibold text-stone-900 dark:text-stone-50">
                        Propuesta de emparejamiento (sin guardar aún)
                    </h3>
                    <p class="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        Respeta tus {session.exclusions.length} regla(s) de exclusión y evita parejas mutuas de 2 personas.
                    </p>
                </div>

                <div class="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onclick={() => {
                            previewRevealed = !previewRevealed;
                        }}
                        class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-stone-50 dark:bg-slate-950 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-rose-300 transition-colors cursor-pointer"
                    >
                        {#if previewRevealed}
                            <EyeOff class="w-3.5 h-3.5" />
                            <span>Ocultar propuesta</span>
                        {:else}
                            <Eye class="w-3.5 h-3.5" />
                            <span>Revelar propuesta</span>
                        {/if}
                    </button>

                    <button
                        type="button"
                        onclick={handleGenerateProposal}
                        disabled={executeDrawMutation.isPending}
                        class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/30 text-xs font-semibold text-amber-900 dark:text-amber-300 hover:bg-amber-100/80 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                        <RefreshCw class="w-3.5 h-3.5" />
                        <span>Re-emparejar</span>
                    </button>
                </div>
            </div>

            {#if previewRevealed}
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {#each proposedPairings as pair ( pair.giver.participantId )}
                        <div class="rounded-lg bg-stone-50 dark:bg-slate-950/70 border border-stone-200/80 dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                            <span class="font-medium text-stone-800 dark:text-stone-200 truncate">
                                {pair.giver.props.memberName}
                            </span>
                            <ArrowRight class="w-3.5 h-3.5 text-rose-600 dark:text-amber-400 shrink-0" />
                            <span class="font-semibold text-rose-700 dark:text-amber-300 truncate">
                                {pair.receiver.props.memberName}
                            </span>
                        </div>
                    {/each}
                </div>
            {:else}
                <div class="rounded-lg bg-stone-50 dark:bg-slate-950/70 border border-dashed border-stone-300 dark:border-slate-700 p-4 text-center text-xs text-stone-600 dark:text-stone-400">
                    Propuesta lista para {proposedPairings.length} participantes. Mantenemos los nombres ocultos porque tú también participas; pulsa <strong>«Revelar propuesta»</strong> si deseas revisarla antes de confirmar.
                </div>
            {/if}

            <label class="flex items-center gap-2 text-xs text-stone-700 dark:text-stone-300 cursor-pointer pt-2 border-t border-stone-200/80 dark:border-slate-800">
                <input
                    type="checkbox"
                    bind:checked={sendResultEmails}
                    class="rounded border-stone-300 dark:border-slate-600 accent-rose-700"
                />
                <span>Enviar resultado del sorteo por correo a cada participante</span>
            </label>
        </div>
    {/if}

    {#snippet footer()}
        {#if !proposedPairings}
            <button
                type="button"
                onclick={() => {
                    open = false;
                }}
                class="px-4 py-2 rounded-xl text-xs sm:text-sm font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
                Cerrar
            </button>

            <Tooltip
                text={`Agrega ${missingParticipants} participante(s) más (mínimo 3) para generar el sorteo.`}
                disabled={canDraw}
                focusable={false}
                side="top"
                align="end"
            >
                <button
                    type="button"
                    disabled={!canDraw || updateExclusionsMutation.isPending}
                    onclick={handleGenerateProposal}
                    class="cta-sheen inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-700 via-rose-600 to-amber-600 dark:from-rose-600 dark:via-rose-500 dark:to-amber-500 text-white text-xs sm:text-sm font-semibold hover:brightness-110 active:scale-[0.98] transition-all shadow-md shadow-rose-950/25 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                    <Shuffle class="w-4 h-4" />
                    <span>Generar sorteo</span>
                </button>
            </Tooltip>
        {:else}
            <button
                type="button"
                onclick={() => {
                    proposedPairings = null;
                }}
                disabled={executeDrawMutation.isPending}
                class="px-4 py-2 rounded-xl text-xs sm:text-sm font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
            >
                Descartar propuesta
            </button>

            <button
                type="button"
                onclick={() => executeDrawMutation.mutate()}
                disabled={executeDrawMutation.isPending}
                class="cta-sheen inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-700 via-rose-600 to-amber-600 dark:from-rose-600 dark:via-rose-500 dark:to-amber-500 text-white text-xs sm:text-sm font-semibold hover:brightness-110 active:scale-[0.98] transition-all shadow-md shadow-rose-950/25 disabled:opacity-60 cursor-pointer"
            >
                <Send class="w-4 h-4" />
                <span>
                    {executeDrawMutation.isPending
                        ? 'Confirmando...'
                        : 'Confirmar sorteo y notificar'}
                </span>
            </button>
        {/if}
    {/snippet}
</Dialog>
