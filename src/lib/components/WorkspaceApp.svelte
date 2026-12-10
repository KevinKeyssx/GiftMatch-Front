<script lang="ts">
  import { browser } from '$app/env';
  import { replaceState } from '$app/navigation';
  import { page } from '$app/state';
  import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
  import { Check, CheckCircle2, Copy, Info, KeyRound, Plus, ShieldCheck, Shuffle, Sparkles } from 'lucide-svelte';
  import { fly } from 'svelte/transition';
  import type { SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
  import { Budget } from '../../domain/value-objects/Budget.ts';
  import CreateSessionModal from './CreateSessionModal.svelte';
  import EventScheduleCard from './EventScheduleCard.svelte';
  import GenerateGiveaway from './GenerateGiveaway.svelte';
  import GuestRoomView from './GuestRoomView.svelte';
  import ParticipantManager from './ParticipantManager.svelte';
  import ReminderPanel from './ReminderPanel.svelte';
  import SealedAssignmentCard from './SealedAssignmentCard.svelte';
  import SessionSidebar from '../layout/SessionSidebar.svelte';
  import SignInLanding from './SignInLanding.svelte';
  import Footer from '../layout/Footer.svelte';
  import TopNavBar from '../layout/Header.svelte';
  import WishlistEditor from './WishlistEditor.svelte';
  import SessionBannerBackground from './ui/SessionBannerBackground.svelte';
  import Tooltip from './ui/Tooltip.svelte';
  import { invalidateAllSessionQueries, invalidateWorkspaceQueries, queryKeys } from '#lib/queries/keys.ts';
  import { authStore } from '#lib/stores/auth.svelte.ts';
  import { getServices } from '#lib/stores/services.ts';
  import { formatDateTimeEs } from '#lib/utils/dateFormat.ts';

  import type { WorkspaceSeoState } from '#lib/seo/seoConfig.ts';

  type ActiveTab = 'group' | 'envelope' | 'wishlist' | 'reminders';

  interface Props {
    initialCode?           : string;
    initialHasSessionHint? : boolean;
    onSeoStateChange?      : ( nextState: WorkspaceSeoState ) => void;
  }

  let {
    initialCode = '',
    initialHasSessionHint = false,
    onSeoStateChange,
  }: Props = $props();

  const services = getServices();
  const queryClient = useQueryClient();

  let preferredSessionId = $state<string | null>( null );
  let activeTab = $state<ActiveTab>( 'group' );
  let sessionModalOpen = $state( false );
  let editingSession = $state<SecretSantaSession | null>( null );
  let deletingSessionId = $state<string | null>( null );
  let mobileMenuOpen = $state( false );
  let workspaceError = $state<string | null>( null );
  let giveawayDialogOpen = $state( false );
  let drawSuccessMsg = $state<string | null>( null );

  // Magic-link / Room Code state
  let activeGuestSession = $state<SecretSantaSession | null>( null );
  let joiningByCode = $state( false );
  let joinCodeError = $state<string | null>( null );
  let autoCodeHandled = $state<string | null>( null );
  let copiedInviteLink = $state( false );

  let isGoogleAdmin = $derived( authStore.isGoogleAdmin );

  // 1. TanStack Query: Administered sessions (Google Admins only)
  const adminSessionsQuery = createQuery( () => ({
    queryKey : queryKeys.adminSessions( authStore.user?.uid ?? '' ),
    queryFn  : () => services.sessionRepo.listSessionsByAdmin( authStore.user!.uid ),
    enabled  : browser && Boolean( isGoogleAdmin && authStore.user?.uid ),
  }) );

  // 2. TanStack Query: Participant memberships by verified Google email
  const myMembershipsQuery = createQuery( () => ({
    queryKey : queryKeys.myMemberships( authStore.user?.email ?? '' ),
    queryFn  : () => services.sessionRepo.listMembershipsByEmail( authStore.user!.email ),
    enabled  : browser && Boolean( isGoogleAdmin && authStore.user?.email ),
  }) );

  let adminSessions = $derived( adminSessionsQuery.data ?? [] );
  let myMemberships = $derived( myMembershipsQuery.data ?? [] );

  let adminSessionIds = $derived( new Set( adminSessions.map( ( s ) => s.id ) ) );
  let invitedMemberships = $derived(
    myMemberships.filter( ( m ) => !adminSessionIds.has( m.sessionId ) ),
  );

  // Resolve ?code=XXXXXX from URL automatically once auth is ready
  $effect( () => {
    if ( !authStore.authReady ) return;
    const rawCode = page.url.searchParams.get( 'code' )?.trim().toUpperCase() ?? '';
    if ( !rawCode || autoCodeHandled === rawCode ) return;
    autoCodeHandled = rawCode;
    void handleJoinByCode( rawCode, false );
  });

  // Derive selectedSessionId synchronously so dependent queries enable without waiting on an extra effect cycle
  let selectedSessionId = $derived.by<string | null>( () => {
    if ( !isGoogleAdmin || !authStore.user ) {
      return null;
    }

    if (
      preferredSessionId &&
      (
        adminSessions.some( ( s ) => s.id === preferredSessionId ) ||
        myMemberships.some( ( m ) => m.sessionId === preferredSessionId )
      )
    ) {
      return preferredSessionId;
    }

    if ( adminSessions.length > 0 ) {
      return adminSessions[ 0 ].id;
    }

    if ( myMemberships.length > 0 ) {
      return myMemberships[ 0 ].sessionId;
    }

    return null;
  });

  function withRequestTimeout<T>( promise: Promise<T>, timeoutMs = 15000 ): Promise<T> {
    return new Promise<T>( ( resolve, reject ) => {
      const timerId = setTimeout( () => {
        reject( new Error( 'La carga tardó demasiado. Verifica tu conexión e inténtalo nuevamente.' ) );
      }, timeoutMs );

      promise.then(
        ( value ) => {
          clearTimeout( timerId );
          resolve( value );
        },
        ( error ) => {
          clearTimeout( timerId );
          reject( error );
        },
      );
    });
  }

  let selectedAdminSession = $derived(
    adminSessions.find( ( s ) => s.id === selectedSessionId ) ?? null,
  );
  let selectedMembership = $derived(
    myMemberships.find( ( m ) => m.sessionId === selectedSessionId ) ?? null,
  );

  // Ensure activeTab is always valid for current role (admin vs participant)
  $effect( () => {
    if ( !selectedSessionId ) return;
    if ( selectedAdminSession ) {
      if ( !selectedMembership && ( activeTab === 'envelope' || activeTab === 'wishlist' ) ) {
        activeTab = 'group';
      }
    } else if ( selectedMembership ) {
      if ( activeTab === 'group' || activeTab === 'reminders' ) {
        activeTab = 'envelope';
      }
    }
  });

  // 3. TanStack Query: Selected admin session details
  const sessionAdminDetailQuery = createQuery( () => {
    const sess = selectedAdminSession;
    const sessId = sess?.id ?? '';
    const sessStatus = sess?.status ?? 'draft';
    const uid = authStore.user?.uid ?? '';
    return {
      queryKey : queryKeys.sessionAdminDetail( sessId, uid ),
      queryFn  : async () => {
        if ( !sessId || !uid ) {
          return {
            participants : [],
            wishlists    : [],
            reminders    : [],
            assignments  : [],
          };
        }
        const shouldLoadAssignments = sessStatus === 'drawn' || sessStatus === 'completed';
        const [ participants, wishlists, reminders, assignments ] = await withRequestTimeout(
          Promise.all([
            services.sessionRepo.listMembershipsBySession( sessId, uid ),
            services.wishlistRepo.listSessionWishlistsForAdmin( sessId, uid ),
            services.reminderRepo.listBySession( sessId, uid ),
            shouldLoadAssignments
              ? services.getAdminDrawResultsUseCase.execute( sessId, uid )
              : Promise.resolve( [] ),
          ]),
        );
        return { participants, wishlists, reminders, assignments };
      },
      enabled  : browser && Boolean( isGoogleAdmin && sessId && uid ),
    };
  });

  // 4. TanStack Query: Authenticated participant's own wishlist in admin workspace
  const myWishlistQuery = createQuery( () => {
    const sessId = selectedSessionId ?? '';
    const partId = selectedMembership?.participantId ?? '';
    return {
      queryKey : queryKeys.myWishlist( sessId, partId ),
      queryFn  : () => services.wishlistRepo.getWishlist( sessId, partId ),
      enabled  : browser && Boolean( isGoogleAdmin && sessId && partId ),
    };
  });

  // Reset dialog & transient banner message if selected session changes
  $effect( () => {
    void selectedSessionId;
    giveawayDialogOpen = false;
    drawSuccessMsg = null;
  });

  // 5. TanStack Mutation: Delete admin session
  const deleteSessionMutation = createMutation( () => ({
    mutationFn: async ( session: SecretSantaSession ) => {
      if ( !authStore.user ) return;
      deletingSessionId = session.id;
      await services.deleteSessionUseCase.execute( session, authStore.user.uid );
    },
    onSuccess: async ( _data, deletedSession ) => {
      if ( preferredSessionId === deletedSession.id ) {
        preferredSessionId = null;
      }
      if ( authStore.user ) {
        await invalidateWorkspaceQueries( queryClient, authStore.user.uid, authStore.user.email );
      }
    },
    onError: ( err ) => {
      workspaceError =
        err instanceof Error ? err.message : 'No se pudo eliminar la sesión seleccionada.';
    },
    onSettled: () => {
      deletingSessionId = null;
    },
  }));

  async function handleJoinByCode( rawCode: string, updateUrl = true ): Promise<void> {
    joiningByCode = true;
    joinCodeError = null;
    try {
      const currentUser = await authStore.ensureGuestSession();
      const foundSession = await services.joinSessionByCodeUseCase.execute( rawCode );

      if (
        !currentUser.isAnonymous &&
        currentUser.emailVerified &&
        foundSession.props.adminUid === currentUser.uid
      ) {
        activeGuestSession = null;
        preferredSessionId = foundSession.id;
        activeTab = 'group';
      } else {
        activeGuestSession = foundSession;
      }

      if ( updateUrl && typeof window !== 'undefined' ) {
        replaceState( `/?code=${encodeURIComponent( foundSession.joinCode )}`, {} );
      }
    } catch ( err ) {
      joinCodeError =
        err instanceof Error
          ? err.message
          : 'No pudimos acceder a la sala. Verifica el código ingresado.';
      activeGuestSession = null;
    } finally {
      joiningByCode = false;
    }
  }

  async function handleGoogleSignIn(): Promise<void> {
    joinCodeError = null;
    const signedUser = await authStore.signInWithGoogle();
    if ( !signedUser ) return;

    if ( activeGuestSession && activeGuestSession.props.adminUid === signedUser.uid ) {
      preferredSessionId = activeGuestSession.id;
      activeTab = 'group';
      activeGuestSession = null;
    } else if ( !activeGuestSession ) {
      if ( typeof window !== 'undefined' && page.url.searchParams.has( 'code' ) ) {
        replaceState( '/', {} );
      }
    }
  }

  function handleExitGuestRoom(): void {
    activeGuestSession = null;
    joinCodeError = null;
    if ( typeof window !== 'undefined' && page.url.searchParams.has( 'code' ) ) {
      replaceState( '/', {} );
    }
  }

  function handleGoToAdminHome(): void {
    activeGuestSession = null;
    if ( typeof window !== 'undefined' && page.url.searchParams.has( 'code' ) ) {
      replaceState( '/', {} );
    }
  }

  async function handleCopyInviteLink( joinCode: string ): Promise<void> {
    if ( typeof window === 'undefined' || !joinCode ) return;
    const inviteUrl = `${window.location.origin}/?code=${joinCode}`;
    try {
      await navigator.clipboard.writeText( inviteUrl );
      copiedInviteLink = true;
      setTimeout( () => {
        copiedInviteLink = false;
      }, 2400 );
    } catch {
      workspaceError = `No se pudo copiar automáticamente. Comparte este enlace: ${inviteUrl}`;
    }
  }

  function handleSelectSession( sessionId: string ): void {
    preferredSessionId = sessionId;
    const isAdminOfSession = adminSessions.some( ( s ) => s.id === sessionId );
    activeTab = isAdminOfSession ? 'group' : 'envelope';
  }

  function handleOpenCreateModal(): void {
    editingSession = null;
    sessionModalOpen = true;
  }

  function handleOpenEditModal( session: SecretSantaSession ): void {
    editingSession = session;
    sessionModalOpen = true;
  }

  async function handleDeleteSession( session: SecretSantaSession ): Promise<void> {
    workspaceError = null;
    await deleteSessionMutation.mutateAsync( session );
  }

  function handleSessionSaved( savedSessionId: string ): void {
    preferredSessionId = savedSessionId;
    activeTab = 'group';
  }

  let loadingWorkspace = $derived(
    ( adminSessionsQuery.isPending || myMembershipsQuery.isPending ) &&
      adminSessions.length === 0 &&
      myMemberships.length === 0,
  );

  let activeTitle = $derived(
    selectedAdminSession?.title ?? selectedMembership?.props.sessionTitle ?? '',
  );
  let activeDescription = $derived(
    selectedAdminSession?.props.description ?? selectedMembership?.props.sessionDescription ?? '',
  );
  let activeEventDate = $derived(
    selectedAdminSession?.props.eventDate ?? selectedMembership?.props.eventDate ?? '',
  );
  let activeCurrency = $derived(
    selectedAdminSession?.props.currency ?? selectedMembership?.props.currency ?? 'USD',
  );
  let activeMaxBudget = $derived(
    selectedAdminSession?.props.maxBudget ?? selectedMembership?.props.maxBudget ?? 30,
  );
  let activeStatus = $derived(
    selectedAdminSession?.status ?? selectedMembership?.props.sessionStatus ?? 'draft',
  );
  let activeCreatedAt = $derived(
    selectedAdminSession?.props.createdAt ?? selectedMembership?.props.createdAt ?? null,
  );
  let activeUpdatedAt = $derived(
    selectedAdminSession?.props.updatedAt ?? selectedMembership?.props.updatedAt ?? null,
  );
  let activeBackgroundImageUrl = $derived(
    selectedAdminSession?.props.backgroundImageUrl ??
      selectedMembership?.props.backgroundImageUrl ??
      '',
  );
  let activeEventTime = $derived( selectedAdminSession?.props.eventTime ?? '' );
  let activeEventLocation = $derived( selectedAdminSession?.props.eventLocation ?? '' );
  let activeDaysUntil = $derived(
    selectedAdminSession?.daysUntilEvent ?? 0,
  );

  let adminParticipants = $derived( sessionAdminDetailQuery.data?.participants ?? [] );

  const markCompletedMutation = createMutation( () => ({
    mutationFn: async () => {
      if ( !selectedAdminSession ) return;
      await services.sessionRepo.updateSessionStatus(
        selectedAdminSession.id,
        'completed',
        adminParticipants,
      );
    },
    onSuccess: async () => {
      if ( !selectedAdminSession || !authStore.user ) return;
      await invalidateAllSessionQueries( queryClient, {
        uid           : authStore.user.uid,
        email         : authStore.user.email,
        sessionId     : selectedAdminSession.id,
        participantId : selectedMembership?.participantId ?? null,
      });
    },
  }));

  let queryErrorText = $derived(
    workspaceError ??
      ( adminSessionsQuery.error instanceof Error ? adminSessionsQuery.error.message : null ) ??
      ( myMembershipsQuery.error instanceof Error ? myMembershipsQuery.error.message : null ) ??
      ( sessionAdminDetailQuery.error instanceof Error
        ? sessionAdminDetailQuery.error.message
        : null ) ??
      ( markCompletedMutation.error instanceof Error ? markCompletedMutation.error.message : null ),
  );

  function handleOpenGiveawayDialog(): void {
    drawSuccessMsg = null;
    giveawayDialogOpen = true;
  }

  let urlInitialCode = $derived(
    ( ( browser ? page.url.searchParams.get( 'code' ) : null ) ?? initialCode ).trim().toUpperCase(),
  );

  $effect( () => {
    const title = activeGuestSession?.title
      ?? selectedAdminSession?.title
      ?? selectedMembership?.props.sessionTitle
      ?? null;
    const isPrivate = Boolean(
      activeGuestSession
      || urlInitialCode
      || ( isGoogleAdmin && authStore.user ),
    );
    onSeoStateChange?.({
      sessionTitle  : title,
      isPrivateView : isPrivate,
    });
  });
  let hasPendingSessionRestore = $derived(
    browser ? ( authStore.hasSessionHint && !authStore.authReady ) : initialHasSessionHint,
  );
</script>

{#if ( joiningByCode || hasPendingSessionRestore || ( browser && !authStore.authReady && Boolean( urlInitialCode ) ) ) && !activeGuestSession}
  <div class="min-h-screen atelier-canvas bg-[#FDFBF7] dark:bg-[#0B0E14] flex items-center justify-center">
    <div class="flex flex-col items-center gap-3 text-sm text-stone-500 dark:text-stone-400 font-medium">
      <img
        src="/logo.avif"
        alt="Logo de GiftMatch"
        class="w-12 h-12 object-contain animate-float-slow"
      />
      <div class="flex items-center gap-2">
        <Sparkles class="w-4 h-4 text-rose-600 dark:text-amber-400 animate-spin" />
        <span>{joiningByCode ? 'Entrando a la sala...' : 'Cargando GiftMatch...'}</span>
      </div>
    </div>
  </div>
{:else if activeGuestSession && authStore.user}
  <GuestRoomView
    session={activeGuestSession}
    user={authStore.user}
    isGoogleUser={isGoogleAdmin}
    upgradingAuth={authStore.signingIn}
    authError={authStore.authError}
    onExitRoom={handleExitGuestRoom}
    onSignInGoogle={handleGoogleSignIn}
    onGoToAdminHome={handleGoToAdminHome}
  />
{:else if !browser || !authStore.authReady || !isGoogleAdmin || !authStore.user}
  <SignInLanding
    onJoinByCode={( code ) => handleJoinByCode( code, true )}
    joiningCode={joiningByCode}
    onSignIn={() => void handleGoogleSignIn()}
    signingIn={authStore.signingIn}
    initialCode={urlInitialCode}
    error={joinCodeError ?? authStore.authError}
  />
{:else}
  {@const user = authStore.user}
  <div class="min-h-screen atelier-canvas bg-[#FDFBF7] dark:bg-[#0B0E14] text-stone-900 dark:text-stone-100 flex flex-col transition-colors">
    <TopNavBar
      onOpenNewSession={handleOpenCreateModal}
      onOpenMobileMenu={() => {
        mobileMenuOpen = true;
      }}
      showMobileMenuButton={true}
    />

    <div class="flex-1 flex w-full">
      <SessionSidebar
        {user}
        {adminSessions}
        {invitedMemberships}
        {selectedSessionId}
        {deletingSessionId}
        onSelectSession={handleSelectSession}
        onOpenCreateModal={handleOpenCreateModal}
        onEditSession={handleOpenEditModal}
        onDeleteSession={handleDeleteSession}
        onSignOut={() => void authStore.signOut()}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => {
          mobileMenuOpen = false;
        }}
      />

      <main class="flex-1 min-w-0 p-5 sm:p-8 lg:p-10">
        <div class="max-w-6xl mx-auto space-y-6">
        {#if queryErrorText}
          <div
            role="alert"
            class="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/70 text-sm text-red-700 dark:text-red-300"
          >
            {queryErrorText}
          </div>
        {/if}

        {#if drawSuccessMsg}
          <div
            role="status"
            class="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/70 text-sm text-emerald-800 dark:text-emerald-300"
          >
            <CheckCircle2 class="w-4 h-4 shrink-0 mt-0.5" />
            <span>{drawSuccessMsg}</span>
          </div>
        {/if}

        {#if loadingWorkspace}
          <div class="space-y-4 animate-pulse">
            <div class="h-8 w-64 bg-stone-200 dark:bg-slate-800 rounded-lg"></div>
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {#each [ 1, 2, 3, 4 ] as item ( item )}
                <div class="h-24 bg-stone-200/80 dark:bg-slate-800/80 rounded-2xl"></div>
              {/each}
            </div>
          </div>
        {:else if !selectedSessionId || ( !selectedAdminSession && !selectedMembership )}
          <div
            in:fly={{ y: 12, duration: 300 }}
            class="atelier-invitation max-w-2xl mx-auto my-10 rounded-3xl p-8 sm:p-10 text-center space-y-5"
          >
            <img
              src="/logo.avif"
              alt="Logo de GiftMatch"
              class="w-16 h-16 object-contain mx-auto animate-float-slow"
            />
            <div class="space-y-2">
              <h1 class="font-display text-3xl font-semibold text-stone-900 dark:text-stone-50">
                Bienvenido a GiftMatch
              </h1>
              <p class="text-sm text-stone-600 dark:text-stone-300 leading-relaxed max-w-md mx-auto">
                Crea tu primera sesión de amigos secretos para definir el presupuesto máximo automático, compartir el código de sala con tu grupo, generar el sorteo privado y programar recordatorios por correo.
              </p>
            </div>
            <button
              type="button"
              onclick={handleOpenCreateModal}
              class="cta-sheen inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-linear-to-r from-rose-700 via-rose-600 to-amber-600 text-white text-sm font-semibold"
            >
              <Plus class="w-4 h-4" />
              <span>Crear mi primera sesión</span>
            </button>
          </div>
        {:else}
          <!-- Signature Atelier Invitation Session Header -->
          <section class="atelier-invitation rounded-3xl p-6 sm:p-7">
            <SessionBannerBackground imageUrl={activeBackgroundImageUrl} />
            <div class="relative z-10 flex flex-col lg:flex-row lg:items-stretch justify-between gap-5">
              <div class="space-y-2.5 min-w-0">
                <div class="flex flex-wrap items-center gap-2 text-xs">
                  <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-semibold bg-rose-500/12 text-rose-700 dark:text-amber-300 border border-rose-500/20 dark:border-amber-400/25">
                    {selectedAdminSession ? 'Organizador' : 'Participante'}
                  </span>

                  <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-semibold {activeStatus === 'draft'
                    ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border border-amber-500/25'
                    : activeStatus === 'drawn'
                      ? 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border border-emerald-500/25'
                      : 'bg-stone-500/12 text-stone-700 dark:text-stone-300 border border-stone-500/20'}">
                    <span class="w-1.5 h-1.5 rounded-full {activeStatus === 'draft'
                      ? 'bg-amber-500 animate-pulse'
                      : activeStatus === 'drawn'
                        ? 'bg-emerald-500 animate-pulse'
                        : 'bg-stone-400'}"></span>
                    <span>
                      {activeStatus === 'draft'
                        ? 'En preparación'
                        : activeStatus === 'drawn'
                          ? 'Sorteado'
                          : 'Finalizado'}
                    </span>
                  </span>

                  <span class="font-mono tabular-nums text-stone-500 dark:text-stone-400">
                    Máx. {Budget.create( activeMaxBudget, activeCurrency ).format()}
                  </span>
                </div>

                <h1 class="font-display text-3xl sm:text-4xl lg:text-[2.6rem] font-semibold tracking-tight text-stone-900 dark:text-stone-50 leading-tight truncate">
                  {activeTitle}
                </h1>

                {#if activeDescription}
                  <p class="text-sm text-stone-600 dark:text-stone-300 max-w-2xl leading-relaxed">
                    {activeDescription}
                  </p>
                {/if}

                <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-stone-500 dark:text-stone-400 pt-0.5">
                  <span>Creada: {formatDateTimeEs( activeCreatedAt )}</span>
                  <span class="opacity-40">·</span>
                  <span>Actualizada: {formatDateTimeEs( activeUpdatedAt )}</span>
                </div>

                {#if selectedAdminSession && selectedAdminSession.joinCode}
                  <div class="pt-2 flex flex-wrap items-center gap-2.5">
                    <div class="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/85 dark:bg-slate-950/75 border border-rose-200/90 dark:border-amber-400/30 shadow-xs">
                      <KeyRound class="w-3.5 h-3.5 text-rose-700 dark:text-amber-300" />
                      <span class="text-xs text-stone-600 dark:text-stone-300">Código:</span>
                      <span class="font-mono text-sm font-bold tracking-[0.22em] text-rose-800 dark:text-amber-300">
                        {selectedAdminSession.joinCode}
                      </span>
                    </div>

                    <button
                      type="button"
                      onclick={() => void handleCopyInviteLink( selectedAdminSession!.joinCode )}
                      class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200/90 dark:border-white/15 bg-white/85 dark:bg-slate-900/80 text-xs font-semibold text-stone-700 dark:text-stone-100 hover:border-rose-400 dark:hover:border-amber-400/50 hover:-translate-y-0.5 transition-all"
                    >
                      {#if copiedInviteLink}
                        <Check class="w-3.5 h-3.5 text-emerald-500 animate-pop-in" />
                        <span class="text-emerald-700 dark:text-emerald-300">¡Enlace copiado!</span>
                      {:else}
                        <Copy class="w-3.5 h-3.5 text-rose-700 dark:text-amber-300" />
                        <span>Copiar enlace de invitación</span>
                      {/if}
                    </button>
                  </div>
                {/if}
              </div>

              <!-- Right Column: Glass Navigation Tabs + Bottom-Right Draw Action -->
              <div class="flex flex-col lg:items-end justify-between gap-4 shrink-0 self-stretch">
                <nav
                  aria-label="Secciones de la sesión"
                  class="inline-flex flex-wrap items-center gap-1 p-1.5 rounded-2xl bg-white/75 dark:bg-slate-950/70 backdrop-blur-md border border-stone-200/80 dark:border-white/10 self-start lg:self-end shrink-0"
                >
                  {#if selectedAdminSession}
                    <button
                      type="button"
                      onclick={() => {
                        activeTab = 'group';
                      }}
                      class="px-3.5 py-2 rounded-xl text-xs font-semibold transition-all {activeTab === 'group'
                        ? 'bg-linear-to-r from-rose-700 to-amber-600 text-white shadow-sm'
                        : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100/70 dark:hover:bg-white/5'}"
                    >
                      Sorteo y Grupo
                    </button>
                  {/if}
                  {#if selectedMembership}
                    <button
                      type="button"
                      onclick={() => {
                        activeTab = 'envelope';
                      }}
                      class="px-3.5 py-2 rounded-xl text-xs font-semibold transition-all {activeTab === 'envelope'
                        ? 'bg-linear-to-r from-rose-700 to-amber-600 text-white shadow-sm'
                        : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100/70 dark:hover:bg-white/5'}"
                    >
                      Mi Sobre
                    </button>
                    <button
                      type="button"
                      onclick={() => {
                        activeTab = 'wishlist';
                      }}
                      class="px-3.5 py-2 rounded-xl text-xs font-semibold transition-all {activeTab === 'wishlist'
                        ? 'bg-linear-to-r from-rose-700 to-amber-600 text-white shadow-sm'
                        : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100/70 dark:hover:bg-white/5'}"
                    >
                      Mi Regalo
                    </button>
                  {/if}
                  {#if selectedAdminSession}
                    <button
                      type="button"
                      onclick={() => {
                        activeTab = 'reminders';
                      }}
                      class="px-3.5 py-2 rounded-xl text-xs font-semibold transition-all {activeTab === 'reminders'
                        ? 'bg-linear-to-r from-rose-700 to-amber-600 text-white shadow-sm'
                        : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100/70 dark:hover:bg-white/5'}"
                    >
                      Recordatorios
                    </button>
                  {/if}
                </nav>

                {#if selectedAdminSession}
                  <div class="flex items-center gap-2 self-end mt-auto pt-1">
                    {#if selectedAdminSession.status === 'draft'}
                      <Tooltip
                        text="Configura exclusiones y genera la propuesta del sorteo"
                        focusable={false}
                        side="top"
                        align="end"
                      >
                        <button
                          type="button"
                          disabled={sessionAdminDetailQuery.isPending}
                          onclick={handleOpenGiveawayDialog}
                          class="cta-sheen inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-linear-to-r from-rose-700 via-rose-600 to-amber-600 dark:from-rose-600 dark:via-rose-500 dark:to-amber-500 text-white text-xs sm:text-sm font-semibold hover:brightness-110 active:scale-[0.98] transition-all shadow-md shadow-rose-950/30 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Shuffle class="w-4 h-4" />
                          <span>Generar sorteo</span>
                        </button>
                      </Tooltip>
                    {:else if selectedAdminSession.status === 'drawn'}
                      <button
                        type="button"
                        onclick={() => markCompletedMutation.mutate()}
                        disabled={markCompletedMutation.isPending}
                        class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-stone-200/90 dark:border-white/15 bg-white/85 dark:bg-slate-950/80 backdrop-blur-md text-xs sm:text-sm font-semibold text-stone-800 dark:text-stone-100 hover:border-rose-300 dark:hover:border-amber-400/50 transition-all disabled:opacity-60"
                      >
                        <span>
                          {markCompletedMutation.isPending
                            ? 'Actualizando...'
                            : 'Marcar evento finalizado'}
                        </span>
                      </button>

                      <Tooltip
                        title="Sorteo confirmado"
                        text="Cada participante ya puede reclamar su perfil para abrir su sobre. Puedes consultar el estado de notificaciones o revelar parejas abajo."
                        side="bottom"
                        align="end"
                        focusable={false}
                      >
                        <button
                          type="button"
                          aria-label="Estado del sorteo confirmado"
                          class="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-stone-200/90 dark:border-white/15 bg-white/80 dark:bg-slate-950/75 backdrop-blur-md text-stone-600 dark:text-stone-300 hover:text-rose-700 dark:hover:text-amber-300 hover:border-rose-300 dark:hover:border-amber-400/50 transition-colors cursor-help"
                        >
                          <Info class="w-4 h-4" />
                        </button>
                      </Tooltip>
                    {:else}
                      <Tooltip
                        title="Intercambio finalizado"
                        text="Las parejas y listas de regalos siguen disponibles para consulta en cualquier momento."
                        side="bottom"
                        align="end"
                      >
                        <span class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/80 dark:bg-slate-950/75 backdrop-blur-md border border-stone-200/85 dark:border-white/15 text-xs font-semibold text-stone-700 dark:text-stone-200 cursor-help">
                          <ShieldCheck class="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>Sorteo finalizado</span>
                          <Info class="w-3.5 h-3.5 text-stone-400 dark:text-stone-400" />
                        </span>
                      </Tooltip>
                    {/if}
                  </div>
                {/if}
              </div>
            </div>
          </section>

          <!-- Active Section Content -->
          {#if selectedAdminSession}
            <EventScheduleCard
              title={activeTitle}
              description={activeDescription}
              eventDate={activeEventDate}
              eventTime={activeEventTime}
              eventLocation={activeEventLocation}
              daysUntil={activeDaysUntil}
            />
          {/if}

          {#if selectedAdminSession && sessionAdminDetailQuery.isPending && ( activeTab === 'group' || activeTab === 'reminders' )}
            <div class="h-44 rounded-2xl bg-stone-100 dark:bg-slate-900/70 animate-pulse flex items-center justify-center gap-2 text-xs text-stone-500 dark:text-stone-400">
              <Sparkles class="w-4 h-4 text-rose-600 dark:text-amber-400 animate-spin" />
              <span>Cargando detalles de la sesión...</span>
            </div>
          {:else if selectedAdminSession && sessionAdminDetailQuery.isError && ( activeTab === 'group' || activeTab === 'reminders' )}
            <div class="rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/35 p-6 text-center space-y-3">
              <p class="text-xs sm:text-sm text-red-700 dark:text-red-300">
                No pudimos cargar los detalles de la sesión. Verifica tu conexión e inténtalo nuevamente.
              </p>
              <button
                type="button"
                onclick={() => void sessionAdminDetailQuery.refetch()}
                class="px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800 transition-colors cursor-pointer"
              >
                Reintentar carga
              </button>
            </div>
          {:else}
            {#key selectedSessionId + '-' + activeTab}
              <div in:fly={{ y: 8, duration: 200 }}>
                {#if activeTab === 'group' && selectedAdminSession}
                  <ParticipantManager
                    session={selectedAdminSession}
                    adminUid={user.uid}
                    adminEmail={user.email}
                    myParticipantId={selectedMembership?.participantId ?? null}
                    participants={sessionAdminDetailQuery.data?.participants ?? []}
                    wishlists={sessionAdminDetailQuery.data?.wishlists ?? []}
                    assignments={sessionAdminDetailQuery.data?.assignments ?? []}
                  />
                {:else if activeTab === 'envelope' && selectedMembership}
                  <SealedAssignmentCard
                    sessionId={selectedSessionId}
                    sessionStatus={activeStatus}
                    participantId={selectedMembership.participantId}
                    maxBudget={activeMaxBudget}
                    currency={activeCurrency}
                    eventDate={activeEventDate}
                  />
                {:else if activeTab === 'wishlist' && selectedMembership}
                  <WishlistEditor
                    sessionId={selectedSessionId}
                    participantId={selectedMembership.participantId}
                    defaultDisplayName={selectedMembership.props.memberName || user.displayName}
                    maxBudget={activeMaxBudget}
                    currency={activeCurrency}
                    wishlist={myWishlistQuery.data ?? null}
                    adminUid={selectedAdminSession ? user.uid : null}
                  />
                {:else if activeTab === 'reminders' && selectedAdminSession}
                  <ReminderPanel
                    session={selectedAdminSession}
                    adminUid={user.uid}
                    participants={sessionAdminDetailQuery.data?.participants ?? []}
                    wishlists={sessionAdminDetailQuery.data?.wishlists ?? []}
                    reminders={sessionAdminDetailQuery.data?.reminders ?? []}
                  />
                {/if}
              </div>
            {/key}
          {/if}
        {/if}
        </div>
      </main>
    </div>

    <Footer />

    <CreateSessionModal
      isOpen={sessionModalOpen}
      {editingSession}
      {user}
      onClose={() => {
        sessionModalOpen = false;
        editingSession = null;
      }}
      onSaved={handleSessionSaved}
    />

    {#if selectedAdminSession}
      <GenerateGiveaway
        bind:open={giveawayDialogOpen}
        session={selectedAdminSession}
        adminUid={user.uid}
        adminEmail={user.email}
        myParticipantId={selectedMembership?.participantId ?? null}
        participants={sessionAdminDetailQuery.data?.participants ?? []}
        wishlists={sessionAdminDetailQuery.data?.wishlists ?? []}
        onDrawSuccess={( message ) => {
          drawSuccessMsg = message;
          activeTab = 'group';
        }}
      />
    {/if}
  </div>
{/if}
