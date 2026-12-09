<script lang="ts">
    import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
    import {
        AlertCircle,
        ArrowLeft,
        ArrowRight,
        CheckCircle2,
        ImagePlus,
        KeyRound,
        Lock,
        Moon,
        Sparkles,
        Sun,
        UserCheck,
        UserPlus,
        X,
    } from 'lucide-svelte';
    import { fly } from 'svelte/transition';
    import type { AuthenticatedUser } from '../../application/ports/IAuthService.ts';
    import { VALIDATION_LIMITS } from '../../domain/constants/ValidationConstraints.ts';
    import type { ParticipantMembership } from '../../domain/entities/ParticipantMembership.ts';
    import type { RoomProfile } from '../../domain/entities/RoomProfile.ts';
    import type { SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
    import { Budget } from '../../domain/value-objects/Budget.ts';
    import EventScheduleCard from './EventScheduleCard.svelte';
    import SealedAssignmentCard from './SealedAssignmentCard.svelte';
    import WishlistEditor from './WishlistEditor.svelte';
    import Footer from '../layout/Footer.svelte';
    import InputNumber from './ui/InputNumber.svelte';
    import PinInput from './ui/PinInput.svelte';
    import SessionBannerBackground from './ui/SessionBannerBackground.svelte';
    import GoogleIcon from './ui/icons/GoogleIcon.svelte';
    import { queryKeys } from '#lib/queries/keys.ts';
    import { getServices } from '#lib/stores/services.ts';
    import { themeStore } from '#lib/stores/theme.svelte.ts';
    import { formatIsoDateEs } from '#lib/utils/dateFormat.ts';

    interface Props {
        session         : SecretSantaSession;
        user            : AuthenticatedUser;
        isGoogleUser    : boolean;
        upgradingAuth   : boolean;
        authError?      : string | null;
        onExitRoom      : () => void;
        onSignInGoogle  : () => Promise<void>;
        onGoToAdminHome : () => void;
    }

    let {
        session,
        user,
        isGoogleUser,
        upgradingAuth,
        authError = null,
        onExitRoom,
        onSignInGoogle,
        onGoToAdminHome,
    }: Props = $props();

    const services = getServices();
    const queryClient = useQueryClient();

    let switchingProfile = $state( false );
    let showClaimedProfiles = $state<boolean>( false );
    let selectedProfileForClaim = $state<RoomProfile | null>( null );
    let claimEmail = $state( '' );
    let claimPin = $state( '' );
    let claimError = $state<string | null>( null );

    // Self-registration fields (draft only)
    let regName = $state( '' );
    let regEmail = $state( '' );
    let regIdeaTitle = $state( '' );
    let regIdeaDescription = $state( '' );
    let regIdeaUrl = $state( '' );
    let regIdeaPrice = $state<number | null>( null );
    let regIdeaImages = $state<string[]>( [] );
    let uploadingRegImage = $state( false );
    let regError = $state<string | null>( null );
    let regSuccess = $state<string | null>( null );

    const roomProfilesQuery = createQuery( () => ({
        queryKey : queryKeys.roomProfiles( session.id ),
        queryFn  : () => services.sessionRepo.listRoomProfiles( session.id ),
        enabled  : Boolean( session.id && user.uid ),
    }) );

    const myMembershipQuery = createQuery( () => ({
        queryKey : queryKeys.myMembershipInRoom( session.id, user.uid ),
        queryFn  : () =>
            services.sessionRepo.getMyMembershipInSession(
                session.id,
                user.uid,
                user.email ? user.email.trim().toLowerCase() : null,
            ),
        enabled  : Boolean( session.id && user.uid ),
    }) );

    let activeMembership = $derived<ParticipantMembership | null>(
        switchingProfile ? null : ( myMembershipQuery.data ?? null ),
    );

    const myWishlistQuery = createQuery( () => {
        const partId = activeMembership?.participantId ?? '';
        return {
            queryKey : queryKeys.myWishlist( session.id, partId ),
            queryFn  : () => services.wishlistRepo.getWishlist( session.id, partId ),
            enabled  : Boolean( session.id && partId ),
        };
    });

    let roomProfiles = $derived( roomProfilesQuery.data ?? [] );
    let pendingProfiles = $derived<RoomProfile[]>(
        roomProfiles.filter( ( profile ) => !profile.isClaimed ),
    );
    let claimedProfiles = $derived<RoomProfile[]>(
        roomProfiles.filter( ( profile ) => profile.isClaimed ),
    );
    let visibleProfiles = $derived<RoomProfile[]>(
        showClaimedProfiles ? roomProfiles : pendingProfiles,
    );
    let formattedBudget = $derived(
        Budget.create( session.props.maxBudget, session.props.currency ).format(),
    );

    $effect( () => {
        void session.id;
        switchingProfile = false;
        showClaimedProfiles = false;
        selectedProfileForClaim = null;
        claimEmail = '';
        claimPin = '';
        claimError = null;
        regError = null;
        regSuccess = null;
    });

    const claimProfileMutation = createMutation( () => ({
        mutationFn: async () => {
            if ( !selectedProfileForClaim ) {
                throw new Error( 'Selecciona un participante de la lista.' );
            }
            return services.claimParticipantProfileUseCase.execute({
                sessionId      : session.id,
                participantId  : selectedProfileForClaim.participantId,
                participantUid : user.uid,
                requiresPin    : selectedProfileForClaim.requiresPin,
                memberEmail    : claimEmail.trim().toLowerCase(),
                claimPin       : claimPin.trim(),
            });
        },
        onSuccess: async ( claimedMembership ) => {
            claimError = null;
            claimEmail = '';
            claimPin = '';
            selectedProfileForClaim = null;
            switchingProfile = false;
            showClaimedProfiles = false;
            queryClient.setQueryData(
                queryKeys.myMembershipInRoom( session.id, user.uid ),
                claimedMembership,
            );
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: queryKeys.roomProfiles( session.id ) }),
                queryClient.invalidateQueries({
                    queryKey : queryKeys.myMembershipInRoom( session.id, user.uid ),
                }),
                queryClient.invalidateQueries({
                    queryKey : queryKeys.myWishlist( session.id, claimedMembership.participantId ),
                }),
            ]);
        },
        onError: ( err ) => {
            claimError =
                err instanceof Error
                    ? err.message
                    : 'No pudimos verificar tus datos para vincular este perfil.';
        },
    }));

    const selfRegisterMutation = createMutation( () => ({
        mutationFn: async () => {
            const hasAnyIdeaDetail =
                regIdeaTitle.trim().length > 0 ||
                regIdeaDescription.trim().length > 0 ||
                regIdeaUrl.trim().length > 0 ||
                regIdeaImages.length > 0;

            return services.selfRegisterParticipantUseCase.execute({
                session,
                participantUid : user.uid,
                memberName     : regName,
                memberEmail    : regEmail.trim().toLowerCase(),
                initialIdea    : hasAnyIdeaDetail
                    ? {
                            title          : regIdeaTitle.trim() || 'Idea de regalo',
                            description    : regIdeaDescription,
                            purchaseUrl    : regIdeaUrl,
                            estimatedPrice : Number( regIdeaPrice ) || 0,
                            sizeOrNotes    : '',
                            imageUrls      : regIdeaImages,
                        }
                    : null,
            });
        },
        onSuccess: async ( createdMembership ) => {
            regError = null;
            regSuccess = `¡Listo, ${createdMembership.props.memberName}! Ya estás dentro del intercambio.`;
            regName = '';
            regEmail = '';
            regIdeaTitle = '';
            regIdeaDescription = '';
            regIdeaUrl = '';
            regIdeaPrice = null;
            regIdeaImages = [];
            switchingProfile = false;

            queryClient.setQueryData(
                queryKeys.myMembershipInRoom( session.id, user.uid ),
                createdMembership,
            );
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: queryKeys.roomProfiles( session.id ) }),
                queryClient.invalidateQueries({ queryKey: queryKeys.sessionByCode( session.joinCode ) }),
                queryClient.invalidateQueries({
                    queryKey : queryKeys.myWishlist( session.id, createdMembership.participantId ),
                }),
            ]);
        },
        onError: ( err ) => {
            regError = err instanceof Error ? err.message : 'No se pudo completar tu registro.';
        },
    }));

    async function handleImageFileChange( e: Event & { currentTarget: HTMLInputElement } ): Promise<void> {
        const file = e.currentTarget.files?.[ 0 ];
        e.currentTarget.value = '';
        if ( !file ) return;
        if ( regIdeaImages.length >= VALIDATION_LIMITS.MAX_GIFT_IMAGES_PER_IDEA ) {
            regError = `Máximo ${VALIDATION_LIMITS.MAX_GIFT_IMAGES_PER_IDEA} imágenes en tu idea inicial.`;
            return;
        }

        uploadingRegImage = true;
        regError = null;
        try {
            const uploadedUrl = await services.giftImageUploader.uploadGiftImage( file );
            regIdeaImages = [ ...regIdeaImages, uploadedUrl ];
        } catch ( err ) {
            regError = err instanceof Error ? err.message : 'No se pudo subir la imagen.';
        } finally {
            uploadingRegImage = false;
        }
    }

    function removeInitialImage( urlToRemove: string ): void {
        regIdeaImages = regIdeaImages.filter( ( url ) => url !== urlToRemove );
    }

    function handleSelectProfileToClaim( profile: RoomProfile ): void {
        selectedProfileForClaim = profile;
        claimError = null;
        claimPin = '';
        claimEmail = !profile.requiresPin && isGoogleUser && user.email ? user.email : '';
    }

    function handleClaimSubmit( e: SubmitEvent ): void {
        e.preventDefault();
        claimError = null;
        claimProfileMutation.mutate();
    }

    function handleSelfRegisterSubmit( e: SubmitEvent ): void {
        e.preventDefault();
        regError = null;
        regSuccess = null;
        selfRegisterMutation.mutate();
    }
</script>

<div class="min-h-screen atelier-canvas bg-[#FDFBF7] dark:bg-[#0B0E14] text-stone-900 dark:text-stone-100 flex flex-col transition-colors">
    <!-- Clean Guest Top Bar -->
    <header class="sticky top-0 z-30 h-16 bg-[#FAF5EC]/80 dark:bg-[#080A11]/80 backdrop-blur-xl border-b border-stone-200/75 dark:border-white/8">
        <div class="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
                <button
                    type="button"
                    onclick={onExitRoom}
                    class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors"
                >
                    <ArrowLeft class="w-4 h-4" />
                    <span class="hidden sm:inline">Inicio</span>
                </button>
                <div class="inline-flex items-center gap-2 min-w-0">
                    <img
                        src="/logo.avif"
                        alt="Logo de GiftMatch"
                        class="w-8 h-8 object-contain shrink-0"
                    />
                    <span class="font-display font-semibold text-lg sm:text-xl tracking-tight text-stone-900 dark:text-stone-50 truncate">
                        GiftMatch
                    </span>
                </div>
                {#if session.joinCode}
                    <span class="hidden xs:inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200/80 dark:border-rose-800/50 text-[11px] font-mono font-semibold tracking-widest text-rose-700 dark:text-amber-300">
                        {session.joinCode}
                    </span>
                {/if}
            </div>

            <div class="flex items-center gap-2">
                <button
                    type="button"
                    onclick={() => themeStore.toggle()}
                    class="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-stone-700 dark:text-amber-300 hover:border-rose-300 dark:hover:border-amber-400/50 transition-colors"
                    aria-label={themeStore.isDark ? 'Activar modo claro' : 'Activar modo oscuro'}
                >
                    {#if themeStore.isDark}
                        <Sun class="w-4 h-4" />
                    {:else}
                        <Moon class="w-4 h-4" />
                    {/if}
                </button>

                {#if isGoogleUser}
                    <button
                        type="button"
                        onclick={onGoToAdminHome}
                        class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-rose-300 dark:hover:border-amber-400/50 transition-colors"
                    >
                        <span>Mi panel Admin</span>
                    </button>
                {:else}
                    <button
                        type="button"
                        onclick={() => void onSignInGoogle()}
                        disabled={upgradingAuth}
                        aria-label={upgradingAuth ? 'Conectando con Google' : 'Entrar con Google'}
                        title={upgradingAuth ? 'Conectando...' : 'Entrar con Google'}
                        class="inline-flex items-center justify-center gap-1.5 w-9 h-9 sm:w-auto sm:h-auto sm:px-3.5 sm:py-2 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-rose-300 dark:hover:border-amber-400/50 transition-colors disabled:opacity-60 cursor-pointer shrink-0"
                    >
                        <GoogleIcon class="w-4 h-4 shrink-0 {upgradingAuth ? 'animate-pulse' : ''}" aria-hidden="true" />
                        <span class="hidden sm:inline">{upgradingAuth ? 'Conectando...' : 'Entrar con Google'}</span>
                    </button>
                {/if}
            </div>
        </div>
    </header>

    <main class="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        {#if authError}
            <div
                role="alert"
                class="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/70 text-xs sm:text-sm text-red-700 dark:text-red-300"
            >
                <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
            </div>
        {/if}

        <!-- Room Invitation Summary Card -->
        <section class="atelier-invitation rounded-3xl p-6 sm:p-7">
            <SessionBannerBackground imageUrl={session.props.backgroundImageUrl} />
            <div class="relative z-10 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-3">
                    <div class="flex flex-wrap items-center gap-2 text-xs">
                        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold {session.status === 'draft'
                            ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/50'
                            : session.status === 'drawn'
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/50'
                                : 'bg-stone-100 dark:bg-slate-800 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-slate-700'}">
                            {session.status === 'draft'
                                ? 'Registro abierto'
                                : session.status === 'drawn'
                                    ? 'Sorteo realizado'
                                    : 'Finalizado'}
                        </span>
                        <span class="text-stone-500 dark:text-stone-400">Organiza: {session.props.adminName}</span>
                        <span class="text-stone-300 dark:text-slate-700">·</span>
                        <span class="tabular-nums text-stone-600 dark:text-stone-300">{formatIsoDateEs( session.props.eventDate )}</span>
                    </div>

                    <div class="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-rose-50/70 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/40 text-xs">
                        <span class="text-stone-600 dark:text-stone-300">Presupuesto máx.:</span>
                        <span class="font-mono font-semibold text-rose-700 dark:text-amber-300 tabular-nums">
                            {formattedBudget}
                        </span>
                    </div>
                </div>

                <h1 class="font-display text-2xl sm:text-3xl font-semibold text-stone-900 dark:text-stone-50">
                    {session.title}
                </h1>

                {#if session.props.description}
                    <p class="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                        {session.props.description}
                    </p>
                {/if}
            </div>
        </section>

        <EventScheduleCard
            title={session.title}
            description={session.props.description}
            eventDate={session.props.eventDate}
            eventTime={session.props.eventTime}
            eventLocation={session.props.eventLocation}
            daysUntil={session.daysUntilEvent}
        />

        {#if myMembershipQuery.isPending || roomProfilesQuery.isPending}
            <div class="h-44 rounded-2xl bg-stone-100 dark:bg-slate-900/70 animate-pulse flex items-center justify-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                <Sparkles class="w-4 h-4 text-rose-600 dark:text-amber-400 animate-spin" />
                <span>Cargando sala del intercambio...</span>
            </div>
        {:else if activeMembership}
            <!-- Identified Guest Experience -->
            <div in:fly={{ y: 10, duration: 250 }} class="space-y-8">
                <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60">
                    <div class="flex items-center gap-2.5 text-sm text-emerald-900 dark:text-emerald-200">
                        <UserCheck class="w-4 h-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                        <span>
                            Conectado como <strong>{activeMembership.props.memberName}</strong>
                            <span class="text-xs text-emerald-700/80 dark:text-emerald-300/80 ml-1">
                                ({activeMembership.hasEmail ? activeMembership.props.memberEmail : 'Acceso con PIN · sin correo'})
                            </span>
                        </span>
                    </div>

                    <button
                        type="button"
                        onclick={() => {
                            switchingProfile = true;
                            selectedProfileForClaim = null;
                            claimError = null;
                        }}
                        class="text-xs font-medium text-emerald-800 dark:text-emerald-300 hover:underline"
                    >
                        ¿No eres {activeMembership.props.memberName}? Cambiar de perfil
                    </button>
                </div>

                {#if regSuccess}
                    <div
                        role="status"
                        class="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/70 text-sm text-emerald-800 dark:text-emerald-300"
                    >
                        <CheckCircle2 class="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{regSuccess}</span>
                    </div>
                {/if}

                {#if session.status === 'drawn' || session.status === 'completed'}
                    <section class="space-y-3">
                        <h2 class="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
                            Tu Sobre Secreto
                        </h2>
                        <SealedAssignmentCard
                            sessionId={session.id}
                            sessionStatus={session.status}
                            participantId={activeMembership.participantId}
                            maxBudget={session.props.maxBudget}
                            currency={session.props.currency}
                            eventDate={session.props.eventDate}
                        />
                    </section>
                {:else}
                    <div class="rounded-2xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/50 p-5 flex items-start gap-3">
                        <Lock class="w-5 h-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                        <div class="space-y-1">
                            <p class="text-sm font-semibold text-stone-900 dark:text-stone-100">
                                El sorteo aún no se ejecuta
                            </p>
                            <p class="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                                {#if activeMembership.hasEmail}
                                    Cuando {session.props.adminName} ejecute el sorteo, recibirás el aviso en tu correo y tu sobre aparecerá automáticamente aquí arriba. Mientras tanto, completa o actualiza tu lista de deseos.
                                {:else}
                                    Cuando {session.props.adminName} ejecute el sorteo, podrás entrar aquí con este perfil para abrir tu sobre secreto. Mientras tanto, completa o actualiza tu lista de deseos.
                                {/if}
                            </p>
                        </div>
                    </div>
                {/if}

                <section class="space-y-3">
                    <h2 class="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
                        Mi perfil y lista de deseos
                    </h2>
                    <WishlistEditor
                        sessionId={session.id}
                        participantId={activeMembership.participantId}
                        defaultDisplayName={activeMembership.props.memberName}
                        maxBudget={session.props.maxBudget}
                        currency={session.props.currency}
                        wishlist={myWishlistQuery.data ?? null}
                        adminUid={null}
                    />
                </section>
            </div>
        {:else}
            <!-- Unidentified Guest: Claim Existing Profile OR Self-Register (if draft) -->
            <div in:fly={{ y: 10, duration: 250 }} class="space-y-8">
                {#if switchingProfile && myMembershipQuery.data}
                    <div class="flex items-center justify-between px-4 py-3 rounded-xl bg-stone-100 dark:bg-slate-900 border border-stone-200 dark:border-slate-800 text-xs">
                        <span class="text-stone-600 dark:text-stone-300">
                            Selecciona otro perfil de la sala o vuelve al tuyo ({myMembershipQuery.data.props.memberName}).
                        </span>
                        <button
                            type="button"
                            onclick={() => {
                                switchingProfile = false;
                            }}
                            class="font-semibold text-rose-700 dark:text-amber-300 hover:underline"
                        >
                            Volver a mi perfil
                        </button>
                    </div>
                {/if}

                <div class="grid grid-cols-1 {session.canAddParticipants ? 'lg:grid-cols-12' : ''} gap-6 items-start">
                    <!-- Claim existing profile -->
                    <section class="{session.canAddParticipants ? 'lg:col-span-6' : 'max-w-2xl mx-auto w-full'} atelier-card rounded-2xl p-6 space-y-4">
                        <div class="space-y-1">
                            <div class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-700 dark:text-amber-300">
                                <KeyRound class="w-3.5 h-3.5" />
                                <span>¿Ya estás en la lista?</span>
                            </div>
                            <h2 class="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
                                Selecciona tu nombre
                            </h2>
                            <p class="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                                Si el organizador ya te agregó o entraste antes desde otro navegador, elige tu nombre y confirma tu correo o PIN de 4 dígitos para editar tus regalos o abrir tu sobre secreto.
                            </p>
                        </div>

                        {#if roomProfiles.length === 0}
                            <p class="text-sm text-stone-500 dark:text-stone-400 py-4 text-center border border-dashed border-stone-200 dark:border-slate-800 rounded-xl">
                                {session.canAddParticipants
                                    ? 'Todavía no hay participantes registrados. ¡Sé el primero en registrarte!'
                                    : 'No hay perfiles registrados en esta sala.'}
                            </p>
                        {:else if visibleProfiles.length === 0}
                            <p class="text-sm text-stone-500 dark:text-stone-400 py-4 text-center border border-dashed border-stone-200 dark:border-slate-800 rounded-xl">
                                Todos los participantes de la lista ya reclamaron su acceso.
                            </p>
                        {:else}
                            <div class="space-y-2 max-h-72 overflow-y-auto pr-1">
                                {#each visibleProfiles as profile ( profile.participantId )}
                                    {@const isSelected = selectedProfileForClaim?.participantId === profile.participantId}
                                    <button
                                        type="button"
                                        onclick={() => handleSelectProfileToClaim( profile )}
                                        class="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-left transition-all cursor-pointer {isSelected
                                            ? 'border-rose-600 dark:border-amber-400 bg-rose-50/70 dark:bg-rose-950/35'
                                            : 'border-stone-200 dark:border-slate-800 bg-[#FDFBF7] dark:bg-slate-950/60 hover:border-rose-300 dark:hover:border-slate-700'}"
                                    >
                                        <div class="min-w-0">
                                            <p class="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                                                {profile.displayName}
                                            </p>
                                            <p class="text-[11px] text-stone-500 dark:text-stone-400">
                                                {#if profile.requiresPin}
                                                    {profile.isClaimed
                                                        ? 'Perfil activo — confirmar con PIN de 4 dígitos'
                                                        : 'Disponible — requiere PIN de 4 dígitos'}
                                                {:else}
                                                    {profile.isClaimed
                                                        ? 'Perfil activo — confirmar correo para acceder'
                                                        : 'Disponible para reclamar'}
                                                {/if}
                                            </p>
                                        </div>
                                        <ArrowRight class="w-4 h-4 text-stone-400 shrink-0" />
                                    </button>
                                {/each}
                            </div>
                        {/if}

                        {#if claimedProfiles.length > 0}
                            <button
                                type="button"
                                onclick={() => {
                                    showClaimedProfiles = !showClaimedProfiles;
                                    if ( !showClaimedProfiles && selectedProfileForClaim?.isClaimed ) {
                                        selectedProfileForClaim = null;
                                    }
                                }}
                                class="w-full pt-1 text-center text-xs font-medium text-stone-500 dark:text-stone-400 hover:text-rose-700 dark:hover:text-amber-300 transition-colors cursor-pointer"
                            >
                                {showClaimedProfiles
                                    ? 'Ocultar perfiles ya unidos'
                                    : `¿Ya te uniste desde otro navegador? Ver perfiles activos (${claimedProfiles.length})`}
                            </button>
                        {/if}

                        {#if selectedProfileForClaim}
                            <form
                                onsubmit={handleClaimSubmit}
                                class="pt-4 border-t border-stone-200 dark:border-slate-800 space-y-3"
                            >
                                <p class="text-xs font-medium text-stone-700 dark:text-stone-300">
                                    {#if selectedProfileForClaim.requiresPin}
                                        Ingresa el PIN de 4 dígitos asignado a <strong>{selectedProfileForClaim.displayName}</strong>:
                                    {:else}
                                        Confirma el correo electrónico registrado para <strong>{selectedProfileForClaim.displayName}</strong>:
                                    {/if}
                                </p>

                                {#if claimError}
                                    <div
                                        role="alert"
                                        class="flex items-start gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/70 text-xs text-red-700 dark:text-red-300"
                                    >
                                        <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
                                        <span>{claimError}</span>
                                    </div>
                                {/if}

                                {#if selectedProfileForClaim.requiresPin}
                                    <div class="space-y-3">
                                        <div class="flex flex-col sm:flex-row sm:items-center gap-3">
                                            <PinInput
                                                id="claim-pin-input"
                                                bind:value={claimPin}
                                                maxlength={4}
                                                ariaLabel="PIN de 4 dígitos"
                                                required
                                            />
                                            <input
                                                type="email"
                                                maxlength={160}
                                                bind:value={claimEmail}
                                                placeholder="tu-correo@ejemplo.com (opcional, para avisos)"
                                                aria-label="Correo electrónico opcional para recibir notificaciones"
                                                class="flex-1 px-3.5 py-2.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-amber-400 focus:outline-none"
                                            />
                                        </div>

                                        <div class="flex justify-end">
                                            <button
                                                type="submit"
                                                disabled={claimProfileMutation.isPending}
                                                class="cta-sheen px-4 py-2.5 rounded-lg bg-linear-to-r from-rose-700 via-rose-600 to-amber-600 text-white text-xs font-semibold hover:brightness-110 transition-all disabled:opacity-60 whitespace-nowrap cursor-pointer"
                                            >
                                                {claimProfileMutation.isPending ? 'Verificando...' : 'Confirmar y entrar'}
                                            </button>
                                        </div>
                                    </div>
                                {:else}
                                    <div class="flex flex-col sm:flex-row gap-2.5">
                                        <input
                                            type="email"
                                            required
                                            bind:value={claimEmail}
                                            placeholder="tu-correo@ejemplo.com"
                                            class="flex-1 px-3.5 py-2.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-amber-400 focus:outline-none"
                                        />
                                        <button
                                            type="submit"
                                            disabled={claimProfileMutation.isPending}
                                            class="cta-sheen px-4 py-2.5 rounded-lg bg-linear-to-r from-rose-700 via-rose-600 to-amber-600 text-white text-xs font-semibold hover:brightness-110 transition-all disabled:opacity-60 whitespace-nowrap cursor-pointer"
                                        >
                                            {claimProfileMutation.isPending ? 'Verificando...' : 'Confirmar y entrar'}
                                        </button>
                                    </div>
                                {/if}
                            </form>
                        {/if}
                    </section>

                    <!-- Self-registration form (only while session is in draft) -->
                    {#if session.canAddParticipants}
                        <section class="lg:col-span-6 atelier-card rounded-2xl p-6 space-y-4">
                            <div class="space-y-1">
                                <div class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                                    <UserPlus class="w-3.5 h-3.5" />
                                    <span>¿No estás en la lista?</span>
                                </div>
                                <h2 class="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
                                    Regístrate en el intercambio
                                </h2>
                                <p class="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                                    Tu correo solo se usa para enviarte el resultado del sorteo y recuperar tu perfil si entras desde otro dispositivo.
                                </p>
                            </div>

                            {#if regError}
                                <div
                                    role="alert"
                                    class="flex items-start gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/70 text-xs text-red-700 dark:text-red-300"
                                >
                                    <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
                                    <span>{regError}</span>
                                </div>
                            {/if}

                            <form onsubmit={handleSelfRegisterSubmit} class="space-y-4">
                                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label for="guest-name" class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                                            Tu nombre *
                                        </label>
                                        <input
                                            id="guest-name"
                                            type="text"
                                            required
                                            maxlength={VALIDATION_LIMITS.NAME_MAX}
                                            bind:value={regName}
                                            placeholder="Ej. Sofía Ramírez"
                                            class="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-amber-400 focus:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label for="guest-email" class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
                                            Correo electrónico *
                                        </label>
                                        <input
                                            id="guest-email"
                                            type="email"
                                            required
                                            maxlength={VALIDATION_LIMITS.EMAIL_MAX}
                                            bind:value={regEmail}
                                            placeholder="sofia@ejemplo.com"
                                            class="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-amber-400 focus:outline-none"
                                        />
                                    </div>
                                </div>

                                <!-- Optional initial gift idea -->
                                <div class="pt-3 border-t border-stone-200/80 dark:border-slate-800 space-y-3">
                                    <p class="text-xs font-semibold text-stone-700 dark:text-stone-300">
                                        Primera idea de regalo (opcional — podrás añadir más después)
                                    </p>

                                    <input
                                        type="text"
                                        maxlength={VALIDATION_LIMITS.GIFT_TITLE_MAX}
                                        bind:value={regIdeaTitle}
                                        placeholder="¿Qué te gustaría recibir? (Ej. Termo térmico)"
                                        class="w-full px-3.5 py-2 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-amber-400 focus:outline-none"
                                    />

                                    <textarea
                                        rows={2}
                                        maxlength={VALIDATION_LIMITS.GIFT_DESCRIPTION_MAX}
                                        bind:value={regIdeaDescription}
                                        placeholder="Color, talla, detalles o preferencias..."
                                        class="w-full px-3.5 py-2 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-amber-400 focus:outline-none resize-none"
                                    ></textarea>

                                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                        <input
                                            type="url"
                                            maxlength={VALIDATION_LIMITS.PURCHASE_URL_MAX}
                                            bind:value={regIdeaUrl}
                                            placeholder="Enlace https://... (opcional)"
                                            class="sm:col-span-2 px-3.5 py-2 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-amber-400 focus:outline-none"
                                        />
                                        <InputNumber
                                            ariaLabel="Precio aproximado"
                                            min={0}
                                            step={1}
                                            allowDecimal={true}
                                            nullable={true}
                                            bind:value={regIdeaPrice}
                                            placeholder="Precio aprox."
                                        />
                                    </div>

                                    <div class="flex flex-wrap items-center gap-3">
                                        <label class="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-stone-50 dark:bg-slate-950 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-rose-300 cursor-pointer transition-colors">
                                            <ImagePlus class="w-3.5 h-3.5 text-rose-700 dark:text-amber-300" />
                                            <span>{uploadingRegImage ? 'Subiendo foto...' : 'Adjuntar foto'}</span>
                                            <input
                                                type="file"
                                                accept="image/jpeg,image/png,image/webp,image/gif"
                                                onchange={handleImageFileChange}
                                                disabled={uploadingRegImage || regIdeaImages.length >= 3}
                                                class="sr-only"
                                            />
                                        </label>
                                        {#each regIdeaImages as imgUrl (imgUrl)}
                                            <div class="relative w-12 h-12 rounded-lg overflow-hidden border border-stone-200 dark:border-slate-700">
                                                <img src={imgUrl} alt="Referencia de regalo" class="w-full h-full object-cover" />
                                                <button
                                                    type="button"
                                                    onclick={() => removeInitialImage( imgUrl )}
                                                    class="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center"
                                                    aria-label="Quitar foto"
                                                >
                                                    <X class="w-2.5 h-2.5" />
                                                </button>
                                            </div>
                                        {/each}
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={selfRegisterMutation.isPending || uploadingRegImage}
                                    class="cta-sheen w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-linear-to-r from-rose-700 via-rose-600 to-amber-600 text-white text-sm font-semibold hover:brightness-110 transition-all shadow-md shadow-rose-900/15 disabled:opacity-60"
                                >
                                    <UserPlus class="w-4 h-4" />
                                    <span>{selfRegisterMutation.isPending ? 'Registrando...' : 'Unirme al intercambio'}</span>
                                </button>
                            </form>
                        </section>
                    {:else}
                        <p class="text-xs text-center text-stone-500 dark:text-stone-400">
                            El sorteo ya se realizó, por lo que no se admiten nuevos registros. Si ya estabas en la lista, selecciona tu nombre arriba y confirma tu correo.
                        </p>
                    {/if}
                </div>
            </div>
        {/if}
    </main>

    <Footer />
</div>
