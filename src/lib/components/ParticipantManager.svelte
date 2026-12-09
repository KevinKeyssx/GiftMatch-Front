<script lang="ts">
  import { createMutation, useQueryClient } from '@tanstack/svelte-query';
  import {
    AlertCircle,
    ArrowRight,
    Check,
    CheckCircle2,
    Copy,
    Eye,
    EyeOff,
    Gift,
    KeyRound,
    LayoutGrid,
    Mail,
    Table2,
    Trash2,
    UserCheck,
    UserPlus,
  } from 'lucide-svelte';
  import { fly } from 'svelte/transition';
  import { VALIDATION_LIMITS } from '../../domain/constants/ValidationConstraints.ts';
  import type { GiftWishlist } from '../../domain/entities/GiftWishlist.ts';
  import type { ParticipantMembership } from '../../domain/entities/ParticipantMembership.ts';
  import type { SecretAssignment } from '../../domain/entities/SecretAssignment.ts';
  import type { SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
  import { Budget } from '../../domain/value-objects/Budget.ts';
  import AdminWishlistModerationDialog from './AdminWishlistModerationDialog.svelte';
  import Tooltip from './ui/Tooltip.svelte';
  import { invalidateAllSessionQueries } from '#lib/queries/keys.ts';
  import { getServices } from '#lib/stores/services.ts';

  type ViewMode = 'card' | 'table';

  interface Props {
    session         : SecretSantaSession;
    adminUid        : string;
    adminEmail      : string;
    myParticipantId : string | null;
    participants    : readonly ParticipantMembership[];
    wishlists       : readonly GiftWishlist[];
    assignments     : readonly SecretAssignment[];
  }

  let {
    session,
    adminUid,
    adminEmail,
    myParticipantId,
    participants,
    wishlists,
    assignments,
  }: Props = $props();

  const services = getServices();
  const queryClient = useQueryClient();

  let memberName = $state( '' );
  let memberEmail = $state( '' );
  let viewMode = $state<ViewMode>( 'card' );
  let removingId = $state<string | null>( null );
  let copiedPinId = $state<string | null>( null );
  let moderatingParticipantId = $state<string | null>( null );

  let revealAllPairs = $state( false );
  let revealedGiverIds = $state<Record<string, boolean>>( {} );
  let error = $state<string | null>( null );
  let successMsg = $state<string | null>( null );

  $effect( () => {
    void session.id;
    revealAllPairs = false;
    revealedGiverIds = {};
    copiedPinId = null;
    moderatingParticipantId = null;
    error = null;
    successMsg = null;
  });

  let wishlistMap = $derived( new Map( wishlists.map( ( w ) => [ w.props.participantId, w ] ) ) );
  let moderatingParticipant = $derived(
    participants.find( ( p ) => p.participantId === moderatingParticipantId ) ?? null,
  );
  let moderatingWishlist = $derived(
    moderatingParticipantId ? ( wishlistMap.get( moderatingParticipantId ) ?? null ) : null,
  );
  let assignmentByGiverId = $derived(
    new Map( assignments.map( ( a ) => [ a.props.giverParticipantId, a ] ) ),
  );
  let claimedCount = $derived(
    participants.filter( ( p ) => Boolean( p.props.participantUid ) ).length,
  );
  let configuredWishlists = $derived(
    participants.filter( ( p ) => wishlistMap.get( p.participantId )?.isConfigured ).length,
  );
  let notifiedCount = $derived(
    participants.filter( ( p ) => p.notificationStatus === 'sent' ).length,
  );
  let pendingNotificationCount = $derived(
    participants.filter( ( p ) => p.notificationStatus !== 'sent' && p.hasEmail ).length,
  );
  let formattedBudget = $derived(
    Budget.create( session.props.maxBudget, session.props.currency ).format(),
  );
  let readyPercent = $derived(
    participants.length > 0 ? Math.round( ( configuredWishlists / participants.length ) * 100 ) : 0,
  );
  let joinedPercent = $derived(
    participants.length > 0 ? Math.round( ( claimedCount / participants.length ) * 100 ) : 0,
  );
  let isDrawnOrCompleted = $derived(
    session.status === 'drawn' || session.status === 'completed',
  );

  const addParticipantMutation = createMutation( () => ({
    mutationFn: async () => {
      return services.manageParticipantsUseCase.addParticipant({
        session,
        existingParticipants : participants,
        memberName,
        memberEmail          : memberEmail.trim().toLowerCase(),
      });
    },
    onSuccess: async ( created ) => {
      memberName = '';
      memberEmail = '';
      error = null;
      successMsg = created.props.claimPin
        ? `${created.props.memberName} agregado sin correo. PIN de acceso: ${created.props.claimPin}.`
        : 'Participante agregado correctamente.';
      await invalidateAllSessionQueries( queryClient, {
        uid           : adminUid,
        email         : adminEmail,
        sessionId     : session.id,
        participantId : myParticipantId,
      });
    },
    onError: ( err ) => {
      error = err instanceof Error ? err.message : 'No se pudo agregar el participante.';
    },
  }) );

  const removeParticipantMutation = createMutation( () => ({
    mutationFn: async ( membership: ParticipantMembership ) => {
      removingId = membership.id;
      await services.manageParticipantsUseCase.removeParticipant( session, membership );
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
      error = err instanceof Error ? err.message : 'No se pudo eliminar al participante.';
    },
    onSettled: () => {
      removingId = null;
    },
  }) );

  const resendNotificationsMutation = createMutation( () => ({
    mutationFn: async () => {
      const roomUrl =
        typeof window !== 'undefined' && session.joinCode
          ? `${window.location.origin}/?code=${session.joinCode}`
          : '';
      return services.resendDrawNotificationsUseCase.execute({
        session,
        adminUid,
        participants,
        wishlists,
        roomUrl,
      });
    },
    onSuccess: async ( result ) => {
      error = null;
      successMsg = result.infoMessage;
      await invalidateAllSessionQueries( queryClient, {
        uid           : adminUid,
        email         : adminEmail,
        sessionId     : session.id,
        participantId : myParticipantId,
      });
    },
    onError: ( err ) => {
      error = err instanceof Error ? err.message : 'No se pudieron enviar los avisos pendientes.';
    },
  }) );

  function handleAddParticipant( e: SubmitEvent ): void {
    e.preventDefault();
    error = null;
    successMsg = null;
    addParticipantMutation.mutate();
  }

  async function handleCopyPin( participantId: string, memberName: string, pin: string ): Promise<void> {
    if ( typeof navigator === 'undefined' || !navigator.clipboard || !pin ) return;
    const roomUrl =
      typeof window !== 'undefined' && session.joinCode
        ? `${window.location.origin}/?code=${session.joinCode}`
        : '';
    const messageLine = `Hola ${memberName.trim()} 👋🏼 este es tu código: ${pin} 🎁`;
    const inviteText = roomUrl ? `${roomUrl}\n\n${messageLine}` : messageLine;
    await navigator.clipboard.writeText( inviteText );
    copiedPinId = participantId;
    setTimeout( () => {
      if ( copiedPinId === participantId ) {
        copiedPinId = null;
      }
    }, 2000 );
  }

  function toggleRowReveal( giverParticipantId: string ): void {
    revealedGiverIds = {
      ...revealedGiverIds,
      [ giverParticipantId ] : !revealedGiverIds[ giverParticipantId ],
    };
  }
</script>

<div class="space-y-6">
  <!-- Asymmetric Bento KPI Strip -->
  <div class="grid grid-cols-1 sm:grid-cols-12 gap-4">
    <div class="sm:col-span-4 atelier-card atelier-card-hover rounded-2xl p-5 flex flex-col justify-between gap-3">
      <div class="flex items-center justify-between">
        <p class="text-xs font-medium text-stone-500 dark:text-stone-400">Participantes</p>
        <span class="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
          {claimedCount}/{participants.length} unidos
        </span>
      </div>
      <div>
        <p class="text-3xl font-semibold font-mono tabular-nums text-stone-900 dark:text-stone-50">
          {participants.length}
        </p>
        <div class="mt-2.5 h-1.5 w-full rounded-full bg-stone-200/80 dark:bg-white/10 overflow-hidden">
          <div
            class="h-full rounded-full bg-linear-to-r from-emerald-500 to-teal-400 transition-all duration-500"
            style="width: {joinedPercent}%"
          ></div>
        </div>
        <p class="mt-1.5 text-xs text-stone-500 dark:text-stone-400">
          {participants.length < 3 ? 'Mínimo 3 para habilitar el sorteo' : `${joinedPercent}% ya ingresó a la sala`}
        </p>
      </div>
    </div>

    <div class="sm:col-span-4 atelier-invitation atelier-card-hover rounded-2xl p-5 flex flex-col justify-between gap-3">
      <p class="text-xs font-semibold text-rose-700 dark:text-amber-300">Presupuesto máximo</p>
      <div>
        <p class="text-3xl font-semibold font-mono tabular-nums text-rose-700 dark:text-amber-300">
          {formattedBudget}
        </p>
        <p class="mt-1.5 text-xs text-stone-600 dark:text-stone-300">
          {session.props.budgetMode === 'auto' ? 'Calculado automáticamente' : 'Definido manualmente'}
        </p>
      </div>
    </div>

    <div class="sm:col-span-4 atelier-card atelier-card-hover rounded-2xl p-5 flex flex-col justify-between gap-3">
      <div class="flex items-center justify-between">
        <p class="text-xs font-medium text-stone-500 dark:text-stone-400">Perfiles listos</p>
        <span class="text-[11px] font-mono tabular-nums text-rose-700 dark:text-amber-300">
          {readyPercent}%
        </span>
      </div>
      <div>
        <p class="text-3xl font-semibold font-mono tabular-nums text-stone-900 dark:text-stone-50">
          {configuredWishlists}/{participants.length}
        </p>
        <div class="mt-2.5 h-1.5 w-full rounded-full bg-stone-200/80 dark:bg-white/10 overflow-hidden">
          <div
            class="h-full rounded-full bg-linear-to-r from-rose-600 to-amber-500 transition-all duration-500"
            style="width: {readyPercent}%"
          ></div>
        </div>
        <p class="mt-1.5 text-xs text-stone-500 dark:text-stone-400">Con bio o ideas cargadas</p>
      </div>
    </div>
  </div>

  {#if error}
    <div
      role="alert"
      class="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/70 text-sm text-red-700 dark:text-red-300"
    >
      <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{error}</span>
    </div>
  {/if}

  {#if successMsg}
    <div
      role="status"
      class="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/70 text-sm text-emerald-800 dark:text-emerald-300"
    >
      <CheckCircle2 class="w-4 h-4 shrink-0 mt-0.5" />
      <span>{successMsg}</span>
    </div>
  {/if}

  <!-- Admin-Only Draw Results Panel (visible only after draw) -->
  {#if isDrawnOrCompleted && assignments.length > 0}
    <div
      in:fly={{ y: 10, duration: 280 }}
      class="rounded-2xl bg-white dark:bg-slate-900/90 border border-amber-300/70 dark:border-amber-500/30 p-5 sm:p-6 space-y-4 shadow-xs"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 class="font-display text-lg font-semibold text-stone-900 dark:text-stone-50">
            Resultados del sorteo (vista exclusiva del organizador)
          </h3>
          <p class="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Mantén las asignaciones ocultas si compartes pantalla, o revela todas o una por una.
          </p>
        </div>

        <button
          type="button"
          onclick={() => {
            revealAllPairs = !revealAllPairs;
          }}
          class="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/30 text-xs font-semibold text-amber-900 dark:text-amber-300 hover:bg-amber-100/80 dark:hover:bg-amber-950/60 transition-colors"
        >
          {#if revealAllPairs}
            <EyeOff class="w-4 h-4" />
            <span>Ocultar todas las parejas</span>
          {:else}
            <Eye class="w-4 h-4" />
            <span>Ver todos los amigos secretos</span>
          {/if}
        </button>
      </div>

      {#if revealAllPairs}
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
          {#each assignments as assignment (assignment.props.id)}
            <div class="rounded-xl bg-stone-50/90 dark:bg-slate-950/70 border border-stone-200/80 dark:border-slate-800 px-4 py-3 flex items-center justify-between gap-2">
              <div class="min-w-0">
                <p class="text-xs text-stone-500 dark:text-stone-400">Regala</p>
                <p class="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                  {assignment.props.giverName}
                </p>
              </div>
              <ArrowRight class="w-4 h-4 text-rose-600 dark:text-amber-400 shrink-0" />
              <div class="min-w-0 text-right">
                <p class="text-xs text-stone-500 dark:text-stone-400">Amigo secreto</p>
                <p class="text-sm font-semibold text-rose-700 dark:text-amber-300 truncate">
                  {assignment.receiverName}
                </p>
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}

  <!-- Add participant form (only while draft) -->
  {#if session.canAddParticipants}
    <form
      onsubmit={handleAddParticipant}
      class="atelier-card rounded-2xl p-5 space-y-4"
    >
      <div class="flex items-center gap-2">
        <UserPlus class="w-4 h-4 text-rose-700 dark:text-amber-400" />
        <h3 class="text-sm font-semibold text-stone-900 dark:text-stone-100">
          Agregar participante
        </h3>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <input
          type="text"
          required
          maxlength={100}
          bind:value={memberName}
          placeholder="Nombre completo"
          aria-label="Nombre completo del participante"
          class="sm:col-span-5 px-3.5 py-2.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-rose-400 focus:outline-none"
        />
        <input
          type="email"
          maxlength={160}
          bind:value={memberEmail}
          placeholder="correo@ejemplo.com (opcional)"
          aria-label="Correo electrónico del participante (opcional)"
          class="sm:col-span-5 px-3.5 py-2.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm font-mono text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-rose-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={addParticipantMutation.isPending}
          class="sm:col-span-2 cta-sheen px-4 py-2.5 rounded-lg bg-linear-to-r from-rose-700 via-rose-600 to-amber-600 text-white text-sm font-medium hover:brightness-110 transition-all disabled:opacity-60"
        >
          {addParticipantMutation.isPending ? 'Añadiendo...' : 'Añadir'}
        </button>
      </div>
      <p class="text-xs text-stone-500 dark:text-stone-400">
        Si dejas el correo vacío, se generará automáticamente un PIN numérico de 4 dígitos para que pueda reclamar su perfil en la sala.
      </p>
    </form>
  {/if}

  <!-- Participants List & Spoiler-Free Status Panel -->
  <div class="atelier-card rounded-2xl overflow-hidden">
    <div class="px-5 py-4 border-b border-stone-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
      <div class="space-y-1">
        <div class="flex items-center gap-3">
          <h3 class="font-display text-lg font-semibold text-stone-900 dark:text-stone-50">
            Estado de participantes
          </h3>
          <span class="text-xs font-mono text-stone-500 dark:text-stone-400 tabular-nums">
            {participants.length} / {VALIDATION_LIMITS.MAX_PARTICIPANTS} máx.
          </span>
        </div>
        <p class="text-xs text-stone-600 dark:text-stone-400">
          {claimedCount} de {participants.length} ya se unieron · {configuredWishlists} ya subieron perfil/ideas
          {#if isDrawnOrCompleted}
            · {notifiedCount} de {participants.length} notificados por correo
          {/if}
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        {#if isDrawnOrCompleted && pendingNotificationCount > 0}
          <button
            type="button"
            disabled={resendNotificationsMutation.isPending}
            onclick={() => resendNotificationsMutation.mutate()}
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-300 dark:border-amber-500/40 bg-rose-50/70 dark:bg-rose-950/40 text-xs font-semibold text-rose-800 dark:text-amber-300 hover:bg-rose-100/80 transition-colors disabled:opacity-50"
          >
            <Mail class="w-3.5 h-3.5" />
            <span>
              {resendNotificationsMutation.isPending
                ? 'Enviando...'
                : `Enviar avisos pendientes (${pendingNotificationCount})`}
            </span>
          </button>
        {/if}

        <!-- Card (default) / Table view switcher -->
        <div
          class="inline-flex rounded-lg border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-950 p-0.5"
          role="group"
          aria-label="Cambiar vista de participantes"
        >
          <button
            type="button"
            onclick={() => {
              viewMode = 'card';
            }}
            class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors {viewMode === 'card'
              ? 'bg-white dark:bg-slate-800 text-rose-700 dark:text-amber-300 shadow-xs'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'}"
            title="Vista en tarjetas"
          >
            <LayoutGrid class="w-3.5 h-3.5" />
            <span>Tarjetas</span>
          </button>
          <button
            type="button"
            onclick={() => {
              viewMode = 'table';
            }}
            class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors {viewMode === 'table'
              ? 'bg-white dark:bg-slate-800 text-rose-700 dark:text-amber-300 shadow-xs'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'}"
            title="Vista en tabla"
          >
            <Table2 class="w-3.5 h-3.5" />
            <span>Tabla</span>
          </button>
        </div>
      </div>
    </div>

    {#if participants.length === 0}
      <p class="p-8 text-center text-sm text-stone-500 dark:text-stone-400">
        Todavía no hay participantes registrados. Agrega al menos 3 personas o comparte el código de sala.
      </p>
    {:else if viewMode === 'card'}
      <!-- Card View (Default) -->
      <div class="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {#each participants as participant, idx (participant.id)}
          {@const wishlist = wishlistMap.get( participant.participantId )}
          {@const ideaCount = wishlist?.ideaCount ?? 0}
          {@const ready = Boolean( wishlist?.isConfigured )}
          {@const isJoined = Boolean( participant.props.participantUid )}
          {@const notifStatus = participant.notificationStatus}
          {@const assignment = assignmentByGiverId.get( participant.participantId )}
          {@const isPairVisible = revealAllPairs || Boolean( revealedGiverIds[ participant.participantId ] )}
          <article
            in:fly={{ y: 8, duration: 220, delay: Math.min( idx * 30, 150 ) }}
            class="atelier-card atelier-card-hover rounded-xl p-4 flex flex-col justify-between gap-3.5"
          >
            <div class="space-y-2.5">
              <div class="flex items-start justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="w-8 h-8 rounded-full bg-linear-to-br from-rose-600/15 to-amber-500/20 border border-rose-500/20 text-rose-700 dark:text-amber-300 text-xs font-bold flex items-center justify-center shrink-0">
                    {participant.props.memberName.slice( 0, 1 ).toUpperCase()}
                  </span>
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <h4 class="font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {participant.props.memberName}
                      </h4>
                      {#if participant.isAdmin}
                        <span class="text-[11px] font-medium text-rose-700 dark:text-amber-400">
                          · Organizador
                        </span>
                      {/if}
                    </div>
                    {#if participant.hasEmail}
                      <p class="font-mono text-xs text-stone-500 dark:text-stone-400 truncate mt-0.5">
                        {participant.props.memberEmail}
                      </p>
                    {:else}
                      <div class="flex flex-wrap items-center gap-1.5 mt-1">
                        <span class="text-[11px] text-stone-500 dark:text-stone-400">
                          Sin correo
                        </span>
                        {#if participant.props.claimPin}
                          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/10 dark:bg-amber-400/12 border border-rose-500/20 dark:border-amber-400/25 font-mono text-[11px] font-bold tracking-widest text-rose-800 dark:text-amber-300">
                            <KeyRound class="w-3 h-3" />
                            <span>PIN: {participant.props.claimPin}</span>
                          </span>
                          <Tooltip
                            text={copiedPinId === participant.participantId ? '¡Invitación copiada!' : 'Copiar enlace y PIN'}
                            side="top"
                            focusable={false}
                          >
                            <button
                              type="button"
                              onclick={() => void handleCopyPin( participant.participantId, participant.props.memberName, participant.props.claimPin )}
                              class="inline-flex items-center justify-center w-6 h-6 rounded-md border border-stone-200 dark:border-white/15 bg-white/80 dark:bg-slate-900/80 text-stone-600 dark:text-stone-300 hover:border-rose-400 dark:hover:border-amber-400/50 transition-colors cursor-pointer"
                              aria-label="Copiar enlace y PIN de {participant.props.memberName}"
                            >
                              {#if copiedPinId === participant.participantId}
                                <Check class="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                              {:else}
                                <Copy class="w-3 h-3" />
                              {/if}
                            </button>
                          </Tooltip>
                        {/if}
                      </div>
                    {/if}
                  </div>
                </div>

                {#if session.canAddParticipants}
                  <button
                    type="button"
                    disabled={removingId === participant.id}
                    onclick={() => removeParticipantMutation.mutate( participant )}
                    class="p-1.5 rounded-lg text-stone-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors disabled:opacity-40 shrink-0"
                    title="Eliminar participante"
                    aria-label="Eliminar a {participant.props.memberName}"
                  >
                    <Trash2 class="w-4 h-4" />
                  </button>
                {/if}
              </div>

              <!-- Spoiler-free status badges -->
              <div class="pt-2 border-t border-stone-200/70 dark:border-slate-800/80 space-y-1.5 text-xs">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-stone-500 dark:text-stone-400">Acceso a sala</span>
                  {#if isJoined}
                    <span class="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                      <UserCheck class="w-3.5 h-3.5" />
                      <span>Unido</span>
                    </span>
                  {:else}
                    <span class="font-medium text-stone-500 dark:text-stone-400">Pendiente</span>
                  {/if}
                </div>

                <div class="flex items-center justify-between gap-2">
                  <span class="text-stone-500 dark:text-stone-400">Perfil / Regalos</span>
                  {#if ready}
                    <button
                      type="button"
                      onclick={() => {
                        moderatingParticipantId = participant.participantId;
                      }}
                      class="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400 hover:text-rose-700 dark:hover:text-amber-300 font-mono tabular-nums underline decoration-dotted underline-offset-4 transition-colors cursor-pointer"
                      title="Ver y moderar regalos de {participant.props.memberName}"
                    >
                      <Gift class="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {ideaCount > 0
                          ? `Ver regalos (${ideaCount})`
                          : 'Ver perfil'}
                      </span>
                    </button>
                  {:else}
                    <span class="font-medium text-amber-700 dark:text-amber-400">Sin ideas aún</span>
                  {/if}
                </div>

                {#if isDrawnOrCompleted}
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-stone-500 dark:text-stone-400">Notificación</span>
                    {#if notifStatus === 'sent'}
                      <span class="font-medium text-emerald-700 dark:text-emerald-400">
                        Correo enviado
                      </span>
                    {:else if notifStatus === 'preview_only'}
                      <span class="font-medium text-stone-600 dark:text-stone-300">
                        Solo vista previa
                      </span>
                    {:else if !participant.hasEmail}
                      <span class="font-medium text-stone-500 dark:text-stone-400">
                        Pendiente (sin correo)
                      </span>
                    {:else}
                      <span class="font-medium text-amber-700 dark:text-amber-400">Pendiente</span>
                    {/if}
                  </div>
                {/if}
              </div>

              {#if isDrawnOrCompleted}
                <div class="pt-2 border-t border-stone-200/70 dark:border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                  <span class="text-stone-500 dark:text-stone-400">Amigo secreto</span>
                  {#if assignment}
                    <div class="flex items-center gap-2 min-w-0">
                      {#if isPairVisible}
                        <span class="font-semibold text-rose-700 dark:text-amber-300 truncate">
                          {assignment.receiverName}
                        </span>
                      {:else}
                        <span class="text-stone-400 dark:text-stone-500">Oculto</span>
                      {/if}
                      {#if !revealAllPairs}
                        <button
                          type="button"
                          onclick={() => toggleRowReveal( participant.participantId )}
                          class="inline-flex items-center gap-1 font-medium text-stone-600 dark:text-stone-300 hover:text-rose-700 dark:hover:text-amber-300 transition-colors shrink-0"
                          title={isPairVisible ? 'Ocultar amigo secreto' : 'Ver amigo secreto'}
                        >
                          {#if isPairVisible}
                            <EyeOff class="w-3.5 h-3.5" />
                            <span>Ocultar</span>
                          {:else}
                            <Eye class="w-3.5 h-3.5" />
                            <span>Ver</span>
                          {/if}
                        </button>
                      {/if}
                    </div>
                  {:else}
                    <span class="text-stone-400">—</span>
                  {/if}
                </div>
              {/if}
            </div>
          </article>
        {/each}
      </div>
    {:else}
      <!-- Table View -->
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="border-b border-stone-200 dark:border-slate-800 text-xs font-medium text-stone-500 dark:text-stone-400 bg-stone-50/70 dark:bg-slate-950/40">
              <th class="py-3 px-5">Participante</th>
              <th class="py-3 px-5">Correo electrónico</th>
              <th class="py-3 px-5">Acceso</th>
              <th class="py-3 px-5">Perfil / Regalos</th>
              {#if isDrawnOrCompleted}
                <th class="py-3 px-5">Notificación</th>
                <th class="py-3 px-5">Amigo secreto</th>
              {/if}
              {#if session.canAddParticipants}
                <th class="py-3 px-5 text-right">Acción</th>
              {/if}
            </tr>
          </thead>
          <tbody class="divide-y divide-stone-100 dark:divide-slate-800/80 text-sm">
            {#each participants as participant (participant.id)}
              {@const wishlist = wishlistMap.get( participant.participantId )}
              {@const ideaCount = wishlist?.ideaCount ?? 0}
              {@const ready = Boolean( wishlist?.isConfigured )}
              {@const isJoined = Boolean( participant.props.participantUid )}
              {@const notifStatus = participant.notificationStatus}
              {@const assignment = assignmentByGiverId.get( participant.participantId )}
              {@const isPairVisible = revealAllPairs || Boolean( revealedGiverIds[ participant.participantId ] )}
              <tr class="hover:bg-rose-50/30 dark:hover:bg-slate-800/40 transition-colors">
                <td class="py-3.5 px-5 font-medium text-stone-900 dark:text-stone-100">
                  <span>{participant.props.memberName}</span>
                  {#if participant.isAdmin}
                    <span class="ml-2 text-xs font-normal text-stone-500 dark:text-stone-400">
                      · Organizador
                    </span>
                  {/if}
                </td>
                <td class="py-3.5 px-5 font-mono text-xs text-stone-600 dark:text-stone-300">
                  {#if participant.hasEmail}
                    {participant.props.memberEmail}
                  {:else}
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="font-sans text-stone-500 dark:text-stone-400">Sin correo</span>
                      {#if participant.props.claimPin}
                        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/10 dark:bg-amber-400/12 border border-rose-500/20 dark:border-amber-400/25 font-mono text-[11px] font-bold tracking-widest text-rose-800 dark:text-amber-300">
                          PIN: {participant.props.claimPin}
                        </span>
                        <Tooltip
                          text={copiedPinId === participant.participantId ? '¡Invitación copiada!' : 'Copiar enlace y PIN'}
                          side="top"
                          focusable={false}
                        >
                          <button
                            type="button"
                            onclick={() => void handleCopyPin( participant.participantId, participant.props.memberName, participant.props.claimPin )}
                            class="inline-flex items-center justify-center w-6 h-6 rounded-md border border-stone-200 dark:border-white/15 bg-white/80 dark:bg-slate-900/80 text-stone-600 dark:text-stone-300 hover:border-rose-400 dark:hover:border-amber-400/50 transition-colors cursor-pointer"
                            aria-label="Copiar enlace y PIN de {participant.props.memberName}"
                          >
                            {#if copiedPinId === participant.participantId}
                              <Check class="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            {:else}
                              <Copy class="w-3 h-3" />
                            {/if}
                          </button>
                        </Tooltip>
                      {/if}
                    </div>
                  {/if}
                </td>
                <td class="py-3.5 px-5 text-xs">
                  {#if isJoined}
                    <span class="font-medium text-emerald-700 dark:text-emerald-400">Unido</span>
                  {:else}
                    <span class="text-stone-500 dark:text-stone-400">Pendiente</span>
                  {/if}
                </td>
                <td class="py-3.5 px-5 text-xs">
                  {#if ready}
                    <button
                      type="button"
                      onclick={() => {
                        moderatingParticipantId = participant.participantId;
                      }}
                      class="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400 hover:text-rose-700 dark:hover:text-amber-300 font-mono tabular-nums underline decoration-dotted underline-offset-4 transition-colors cursor-pointer"
                      title="Ver y moderar regalos de {participant.props.memberName}"
                    >
                      <Gift class="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {ideaCount > 0
                          ? `Ver regalos (${ideaCount})`
                          : 'Ver perfil'}
                      </span>
                    </button>
                  {:else}
                    <span class="font-medium text-amber-700 dark:text-amber-400">Sin ideas aún</span>
                  {/if}
                </td>
                {#if isDrawnOrCompleted}
                  <td class="py-3.5 px-5 text-xs">
                    {#if notifStatus === 'sent'}
                      <span class="font-medium text-emerald-700 dark:text-emerald-400">Enviado</span>
                    {:else if notifStatus === 'preview_only'}
                      <span class="text-stone-600 dark:text-stone-300">Vista previa</span>
                    {:else if !participant.hasEmail}
                      <span class="text-stone-500 dark:text-stone-400">Sin correo</span>
                    {:else}
                      <span class="font-medium text-amber-700 dark:text-amber-400">Pendiente</span>
                    {/if}
                  </td>
                  <td class="py-3.5 px-5 text-xs">
                    {#if assignment}
                      <div class="flex items-center gap-2.5">
                        {#if isPairVisible}
                          <span class="font-semibold text-rose-700 dark:text-amber-300">
                            {assignment.receiverName}
                          </span>
                        {:else}
                          <span class="text-stone-400 dark:text-stone-500">Oculto</span>
                        {/if}
                        {#if !revealAllPairs}
                          <button
                            type="button"
                            onclick={() => toggleRowReveal( participant.participantId )}
                            class="inline-flex items-center gap-1 text-xs font-medium text-stone-600 dark:text-stone-300 hover:text-rose-700 dark:hover:text-amber-300 transition-colors"
                            title={isPairVisible ? 'Ocultar amigo secreto' : 'Ver amigo secreto'}
                          >
                            {#if isPairVisible}
                              <EyeOff class="w-3.5 h-3.5" />
                              <span>Ocultar</span>
                            {:else}
                              <Eye class="w-3.5 h-3.5" />
                              <span>Ver</span>
                            {/if}
                          </button>
                        {/if}
                      </div>
                    {:else}
                      <span class="text-stone-400">—</span>
                    {/if}
                  </td>
                {/if}
                {#if session.canAddParticipants}
                  <td class="py-3.5 px-5 text-right">
                    <button
                      type="button"
                      disabled={removingId === participant.id}
                      onclick={() => removeParticipantMutation.mutate( participant )}
                      class="p-1.5 rounded-lg text-stone-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors disabled:opacity-40"
                      title="Eliminar participante"
                      aria-label="Eliminar a {participant.props.memberName}"
                    >
                      <Trash2 class="w-4 h-4" />
                    </button>
                  </td>
                {/if}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </div>

  <AdminWishlistModerationDialog
    open={Boolean( moderatingParticipant )}
    onOpenChange={( nextOpen ) => {
      if ( !nextOpen ) {
        moderatingParticipantId = null;
      }
    }}
    {session}
    {adminUid}
    {adminEmail}
    {myParticipantId}
    participant={moderatingParticipant}
    wishlist={moderatingWishlist}
  />
</div>
