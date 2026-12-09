<script lang="ts">
  import { createMutation, useQueryClient } from '@tanstack/svelte-query';
  import {
    AlertCircle,
    Ban,
    Check,
    ExternalLink,
    Image as ImageIcon,
    LayoutGrid,
    Pencil,
    Plus,
    Table2,
    Trash2,
    User,
    X,
  } from 'lucide-svelte';
  import { fly } from 'svelte/transition';
  import type { GiftIdeaInput } from '../../application/use-cases/UpdateGiftWishlistUseCase.ts';
  import {
    type SupportedCurrency,
    VALIDATION_LIMITS,
  } from '../../domain/constants/ValidationConstraints.ts';
  import { type GiftIdea, GiftWishlist } from '../../domain/entities/GiftWishlist.ts';
  import { Budget } from '../../domain/value-objects/Budget.ts';
  import GiftIdeaModal from './GiftIdeaModal.svelte';
  import GiftImageCarousel from './GiftImageCarousel.svelte';
  import { queryKeys } from '#lib/queries/keys.ts';
  import { getServices } from '#lib/stores/services.ts';

  type ViewMode = 'card' | 'table';

  interface Props {
    sessionId: string;
    participantId: string;
    defaultDisplayName: string;
    maxBudget: number;
    currency: SupportedCurrency;
    wishlist: GiftWishlist | null;
    adminUid?: string | null;
  }

  let {
    sessionId,
    participantId,
    defaultDisplayName,
    maxBudget,
    currency,
    wishlist,
    adminUid = null,
  }: Props = $props();

  const services = getServices();
  const queryClient = useQueryClient();

  let displayName = $state('');
  let bio = $state('');
  let avoidItems = $state<string[]>([]);
  let newAvoidItem = $state('');
  let editingName = $state(false);
  let viewMode = $state<ViewMode>('card');
  let modalOpen = $state(false);
  let editingIdea = $state<GiftIdea | null>(null);
  let confirmingDeleteIdeaId = $state<string | null>(null);
  let feedback = $state<{ type: 'success' | 'error'; text: string } | null>(null);

  let ideas = $derived(wishlist?.ideas ?? []);
  let formattedMaxBudget = $derived(Budget.create(maxBudget, currency).format());
  let canAddMoreIdeas = $derived(ideas.length < VALIDATION_LIMITS.MAX_GIFT_IDEAS);

  $effect(() => {
    displayName = wishlist?.props.displayName || defaultDisplayName;
    bio = wishlist?.bio ?? '';
    avoidItems = [...(wishlist?.avoidItems ?? [])];
    editingName = false;
    confirmingDeleteIdeaId = null;
  });

  function snapshotCurrentIdeas(): GiftIdeaInput[] {
    return ideas.map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      purchaseUrl: item.purchaseUrl,
      estimatedPrice: item.estimatedPrice,
      sizeOrNotes: item.sizeOrNotes,
      imageUrls: [...item.imageUrls],
    }));
  }

  const persistWishlistMutation = createMutation(() => ({
    mutationFn: async (params: {
      nextDisplayName: string;
      nextBio: string;
      nextAvoidItems: readonly string[];
      nextIdeas: readonly GiftIdeaInput[];
      successMessage: string;
    }) => {
      await services.updateGiftWishlistUseCase.execute({
        sessionId,
        participantId,
        displayName: params.nextDisplayName,
        bio: params.nextBio,
        avoidItems: params.nextAvoidItems,
        ideas: params.nextIdeas,
      });
      return params.successMessage;
    },
    onSuccess: async (successMessage) => {
      feedback = { type: 'success', text: successMessage };
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.myWishlist(sessionId, participantId),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.roomProfiles(sessionId),
        }),
      ]);
      if (adminUid) {
        await queryClient.invalidateQueries({
          queryKey: queryKeys.sessionAdminDetail(sessionId, adminUid),
        });
      }
    },
    onError: (err) => {
      feedback = {
        type: 'error',
        text: err instanceof Error ? err.message : 'No se pudo actualizar tu lista de regalos.',
      };
    },
  }));

  async function handleSaveIdea(ideaInput: GiftIdeaInput): Promise<void> {
    const baseIdeas = snapshotCurrentIdeas();
    const isUpdating = Boolean(editingIdea);
    const nextIdeas: GiftIdeaInput[] = isUpdating
      ? baseIdeas.map((item) => (item.id === editingIdea?.id ? ideaInput : item))
      : [...baseIdeas, ideaInput];

    await persistWishlistMutation.mutateAsync({
      nextDisplayName: displayName.trim() || defaultDisplayName,
      nextBio: bio,
      nextAvoidItems: avoidItems,
      nextIdeas,
      successMessage: isUpdating
        ? 'Idea de regalo actualizada correctamente.'
        : 'Nueva idea agregada a tu lista de regalos.',
    });
    modalOpen = false;
    editingIdea = null;
  }

  async function handleDeleteIdea(ideaId: string): Promise<void> {
    const nextIdeas = snapshotCurrentIdeas().filter((item) => item.id !== ideaId);

    try {
      await persistWishlistMutation.mutateAsync({
        nextDisplayName: displayName.trim() || defaultDisplayName,
        nextBio: bio,
        nextAvoidItems: avoidItems,
        nextIdeas,
        successMessage: 'Idea de regalo eliminada de tu lista.',
      });
      confirmingDeleteIdeaId = null;
    } catch {
      // handled via mutation onError
    }
  }

  async function handleSaveDisplayName(e: SubmitEvent): Promise<void> {
    e.preventDefault();
    const trimmed = displayName.trim();
    if (!trimmed) {
      feedback = { type: 'error', text: 'Tu nombre visible no puede estar vacío.' };
      return;
    }

    try {
      await persistWishlistMutation.mutateAsync({
        nextDisplayName: trimmed,
        nextBio: bio,
        nextAvoidItems: avoidItems,
        nextIdeas: snapshotCurrentIdeas(),
        successMessage: 'Nombre visible actualizado.',
      });
      editingName = false;
    } catch {
      // handled via mutation onError
    }
  }

  async function handleSaveBio(e: SubmitEvent): Promise<void> {
    e.preventDefault();
    try {
      await persistWishlistMutation.mutateAsync({
        nextDisplayName: displayName.trim() || defaultDisplayName,
        nextBio: bio.trim(),
        nextAvoidItems: avoidItems,
        nextIdeas: snapshotCurrentIdeas(),
        successMessage: 'Descripción personal guardada.',
      });
    } catch {
      // handled via mutation onError
    }
  }

  async function handleAddAvoidItem(e: SubmitEvent): Promise<void> {
    e.preventDefault();
    const clean = newAvoidItem.trim();
    if (!clean) return;
    if (avoidItems.some((item) => item.toLowerCase() === clean.toLowerCase())) {
      newAvoidItem = '';
      return;
    }
    if (avoidItems.length >= VALIDATION_LIMITS.AVOID_ITEMS_MAX) {
      feedback = {
        type: 'error',
        text: `Máximo ${VALIDATION_LIMITS.AVOID_ITEMS_MAX} elementos en "Evitar".`,
      };
      return;
    }
    const nextAvoid = [...avoidItems, clean];
    try {
      await persistWishlistMutation.mutateAsync({
        nextDisplayName: displayName.trim() || defaultDisplayName,
        nextBio: bio,
        nextAvoidItems: nextAvoid,
        nextIdeas: snapshotCurrentIdeas(),
        successMessage: 'Preferencia de "Evitar" actualizada.',
      });
      newAvoidItem = '';
    } catch {
      // handled via mutation onError
    }
  }

  async function handleRemoveAvoidItem(itemToRemove: string): Promise<void> {
    const nextAvoid = avoidItems.filter((item) => item !== itemToRemove);
    try {
      await persistWishlistMutation.mutateAsync({
        nextDisplayName: displayName.trim() || defaultDisplayName,
        nextBio: bio,
        nextAvoidItems: nextAvoid,
        nextIdeas: snapshotCurrentIdeas(),
        successMessage: 'Elemento eliminado de "Evitar".',
      });
    } catch {
      // handled via mutation onError
    }
  }
</script>

<div class="space-y-6">
  <!-- Header Card: Summary, Display Name, View Switcher & New Idea CTA -->
  <div class="atelier-card rounded-2xl p-5 sm:p-6 space-y-4">
    <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
      <div>
        <h2 class="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
          Mis ideas de regalo
        </h2>
        <p class="text-sm text-stone-600 dark:text-stone-400 mt-1">
          Agrega una o varias opciones con fotos de referencia para inspirar a tu amigo secreto. Presupuesto máximo:{' '}
          <span class="font-mono font-semibold text-rose-700 dark:text-amber-300 tabular-nums">
            {formattedMaxBudget}
          </span>
          <span class="mx-2 text-stone-300 dark:text-slate-700">·</span>
          <span class="font-mono text-xs tabular-nums text-stone-500 dark:text-stone-400">
            {ideas.length} / {VALIDATION_LIMITS.MAX_GIFT_IDEAS} ideas
          </span>
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5 shrink-0">
        <!-- Card (default) / Table view switcher -->
        <div
          class="inline-flex rounded-lg border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-950 p-0.5"
          role="group"
          aria-label="Cambiar vista de ideas de regalo"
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

        <button
          type="button"
          disabled={!canAddMoreIdeas || persistWishlistMutation.isPending}
          onclick={() => {
            editingIdea = null;
            modalOpen = true;
          }}
          class="cta-sheen inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-rose-700 via-rose-600 to-amber-600 text-white text-sm font-medium hover:brightness-110 active:scale-[0.98] transition-all shadow-sm shadow-rose-900/15 disabled:opacity-50"
        >
          <Plus class="w-4 h-4" />
          <span>Agregar idea</span>
        </button>
      </div>
    </div>

    <!-- Inline editable display name bar -->
    <div class="pt-3 border-t border-stone-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
      {#if editingName}
        <form onsubmit={handleSaveDisplayName} class="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <label for="wishlist-display-name" class="text-xs font-medium text-stone-600 dark:text-stone-400">
            Tu nombre visible:
          </label>
          <input
            id="wishlist-display-name"
            type="text"
            required
            maxlength={100}
            bind:value={displayName}
            class="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-rose-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={persistWishlistMutation.isPending}
            class="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors disabled:opacity-50"
            title="Guardar nombre"
            aria-label="Guardar nombre visible"
          >
            <Check class="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={persistWishlistMutation.isPending}
            onclick={() => {
              displayName = wishlist?.props.displayName || defaultDisplayName;
              editingName = false;
            }}
            class="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors"
            title="Cancelar"
            aria-label="Cancelar edición de nombre"
          >
            <X class="w-4 h-4" />
          </button>
        </form>
      {:else}
        <div class="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-400">
          <span>Nombre visible en el sobre:</span>
          <span class="font-semibold text-stone-900 dark:text-stone-100">{displayName}</span>
          <button
            type="button"
            onclick={() => {
              editingName = true;
            }}
            class="p-1 rounded-md text-stone-400 hover:text-rose-700 dark:hover:text-amber-300 hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors"
            title="Editar nombre visible"
            aria-label="Editar nombre visible"
          >
            <Pencil class="w-3.5 h-3.5" />
          </button>
        </div>
      {/if}
    </div>

    {#if feedback}
      <div
        role="status"
        class="flex items-center justify-between gap-2.5 p-3 rounded-lg border text-sm {feedback.type === 'success'
          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/70 text-emerald-800 dark:text-emerald-300'
          : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-300'}"
      >
        <div class="flex items-center gap-2">
          {#if feedback.type === 'success'}
            <Check class="w-4 h-4 shrink-0" />
          {:else}
            <AlertCircle class="w-4 h-4 shrink-0" />
          {/if}
          <span>{feedback.text}</span>
        </div>
        <button
          type="button"
          onclick={() => {
            feedback = null;
          }}
          class="p-1 rounded-md opacity-70 hover:opacity-100"
          aria-label="Cerrar aviso"
        >
          <X class="w-3.5 h-3.5" />
        </button>
      </div>
    {/if}
  </div>

  <!-- Ideas list: Empty State, Card Grid (3 cols responsive), or Table -->
  {#if ideas.length === 0}
    <div class="rounded-2xl bg-white dark:bg-slate-900/90 border border-stone-200/90 dark:border-slate-800 p-8 sm:p-10 text-center space-y-4">
      <div class="max-w-xs mx-auto rounded-xl overflow-hidden border border-stone-200/80 dark:border-slate-800">
        <img
          src="/src/assets/images/empty_wishlist_stilllife_1796692161230.jpg"
          alt="Cuaderno abierto para anotar ideas de regalo"
          class="w-full h-36 object-cover"
        />
      </div>
      <div class="space-y-1">
        <h3 class="font-display text-xl font-semibold text-stone-900 dark:text-stone-50">
          Todavía no tienes ideas de regalo
        </h3>
        <p class="text-sm text-stone-600 dark:text-stone-400 max-w-md mx-auto">
          Añade una o más opciones con fotos de referencia, enlace directo de compra y talla o color para facilitar la elección a tu amigo secreto.
        </p>
      </div>
      <button
        type="button"
        onclick={() => {
          editingIdea = null;
          modalOpen = true;
        }}
        class="cta-sheen inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-rose-700 via-rose-600 to-amber-600 text-white text-sm font-medium hover:brightness-110 transition-all"
      >
        <Plus class="w-4 h-4" />
        <span>Agregar mi primera idea</span>
      </button>
    </div>
  {:else if viewMode === 'card'}
    <!-- Responsive 3-column card grid (1 col mobile, 2 cols sm, 3 cols lg) -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {#each ideas as idea, idx (idea.id)}
        {@const exceeds = GiftWishlist.ideaExceedsBudget(idea, maxBudget)}
        {@const hasSafeUrl = GiftWishlist.isIdeaUrlSafe(idea)}
        {@const isConfirmingDelete = confirmingDeleteIdeaId === idea.id}
        <article
          in:fly={{ y: 10, duration: 240, delay: Math.min(idx * 35, 180) }}
          class="rounded-2xl bg-white dark:bg-slate-900/90 border border-stone-200/90 dark:border-slate-800 p-4 flex flex-col justify-between gap-3.5 hover:border-rose-300/80 dark:hover:border-amber-500/40 transition-colors"
        >
          <div class="space-y-3">
            <!-- Image Carousel (up to 3 images) -->
            <GiftImageCarousel
              images={idea.imageUrls}
              title={idea.title}
              aspectClass="aspect-[4/3]"
            />

            <div class="flex items-start justify-between gap-2.5">
              <div class="min-w-0">
                <p class="text-[11px] font-mono tabular-nums text-stone-400 dark:text-stone-500">
                  Idea #{idx + 1}
                </p>
                <h3 class="font-display text-base font-semibold text-stone-900 dark:text-stone-50 leading-snug mt-0.5 break-words">
                  {idea.title}
                </h3>
              </div>

              <!-- Icon-only Edit & Delete controls -->
              <div class="flex items-center gap-1 shrink-0">
                {#if isConfirmingDelete}
                  <button
                    type="button"
                    disabled={persistWishlistMutation.isPending}
                    onclick={() => void handleDeleteIdea(idea.id)}
                    class="p-1.5 rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-50"
                    title="Confirmar eliminación"
                    aria-label="Confirmar eliminación de {idea.title}"
                  >
                    <Check class="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={persistWishlistMutation.isPending}
                    onclick={() => {
                      confirmingDeleteIdeaId = null;
                    }}
                    class="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors"
                    title="Cancelar"
                    aria-label="Cancelar eliminación"
                  >
                    <X class="w-3.5 h-3.5" />
                  </button>
                {:else}
                  <button
                    type="button"
                    disabled={persistWishlistMutation.isPending}
                    onclick={() => {
                      confirmingDeleteIdeaId = null;
                      editingIdea = idea;
                      modalOpen = true;
                    }}
                    class="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:text-rose-700 dark:hover:text-amber-300 hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors"
                    title="Editar idea"
                    aria-label="Editar {idea.title}"
                  >
                    <Pencil class="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={persistWishlistMutation.isPending}
                    onclick={() => {
                      confirmingDeleteIdeaId = idea.id;
                    }}
                    class="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                    title="Eliminar idea"
                    aria-label="Eliminar {idea.title}"
                  >
                    <Trash2 class="w-3.5 h-3.5" />
                  </button>
                {/if}
              </div>
            </div>

            {#if idea.description}
              <p class="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-3">
                {idea.description}
              </p>
            {/if}

            {#if idea.sizeOrNotes}
              <p class="text-xs text-stone-600 dark:text-stone-400">
                <span class="font-medium text-stone-700 dark:text-stone-300">Preferencia:</span>{' '}
                {idea.sizeOrNotes}
              </p>
            {/if}
          </div>

          <div class="pt-3 border-t border-stone-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              {#if idea.estimatedPrice > 0}
                <div class="flex flex-wrap items-center gap-1.5">
                  <span
                    class="font-mono text-sm font-semibold tabular-nums {exceeds
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-stone-900 dark:text-stone-100'}"
                  >
                    {Budget.create(idea.estimatedPrice, currency).format()}
                  </span>
                  {#if exceeds}
                    <span class="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                      · Supera máx.
                    </span>
                  {/if}
                </div>
              {:else}
                <span class="text-xs text-stone-400 dark:text-stone-500">Sin precio estimado</span>
              {/if}
            </div>

            {#if hasSafeUrl}
              <a
                href={idea.purchaseUrl}
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1 text-xs font-medium text-rose-700 dark:text-amber-300 hover:underline shrink-0"
              >
                <span>Ver tienda</span>
                <ExternalLink class="w-3.5 h-3.5" />
              </a>
            {/if}
          </div>
        </article>
      {/each}
    </div>
  {:else}
    <!-- Table View -->
    <div class="rounded-2xl bg-white dark:bg-slate-900/90 border border-stone-200/90 dark:border-slate-800 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="border-b border-stone-200 dark:border-slate-800 text-xs font-medium text-stone-500 dark:text-stone-400 bg-stone-50/70 dark:bg-slate-950/40">
              <th class="py-3 px-4">Fotos</th>
              <th class="py-3 px-4">Regalo sugerido</th>
              <th class="py-3 px-4">Preferencias</th>
              <th class="py-3 px-4">Precio estimado</th>
              <th class="py-3 px-4">Enlace</th>
              <th class="py-3 px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-stone-100 dark:divide-slate-800/80 text-sm">
            {#each ideas as idea (idea.id)}
              {@const exceeds = GiftWishlist.ideaExceedsBudget(idea, maxBudget)}
              {@const hasSafeUrl = GiftWishlist.isIdeaUrlSafe(idea)}
              {@const isConfirmingDelete = confirmingDeleteIdeaId === idea.id}
              {@const thumbUrl = idea.imageUrls[0]}
              <tr class="hover:bg-rose-50/30 dark:hover:bg-slate-800/40 transition-colors">
                <td class="py-3.5 px-4 align-top">
                  {#if thumbUrl}
                    <div class="relative w-12 h-12 rounded-lg overflow-hidden border border-stone-200 dark:border-slate-700 bg-stone-100 dark:bg-slate-800 shrink-0">
                      <img src={thumbUrl} alt={idea.title} class="w-full h-full object-cover" />
                      {#if idea.imageUrls.length > 1}
                        <span class="absolute bottom-0.5 right-0.5 px-1 rounded-xs bg-stone-950/75 text-[10px] font-mono tabular-nums text-white">
                          +{idea.imageUrls.length - 1}
                        </span>
                      {/if}
                    </div>
                  {:else}
                    <div class="w-12 h-12 rounded-lg border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800/60 flex items-center justify-center text-stone-400 dark:text-stone-500">
                      <ImageIcon class="w-4 h-4" />
                    </div>
                  {/if}
                </td>
                <td class="py-3.5 px-4 align-top">
                  <p class="font-medium text-stone-900 dark:text-stone-100">{idea.title}</p>
                  {#if idea.description}
                    <p class="text-xs text-stone-500 dark:text-stone-400 mt-0.5 max-w-md">
                      {idea.description}
                    </p>
                  {/if}
                </td>
                <td class="py-3.5 px-4 align-top text-xs text-stone-600 dark:text-stone-400">
                  {idea.sizeOrNotes || '—'}
                </td>
                <td class="py-3.5 px-4 align-top font-mono text-xs tabular-nums">
                  {#if idea.estimatedPrice > 0}
                    <span
                      class={exceeds
                        ? 'text-amber-700 dark:text-amber-300 font-semibold'
                        : 'text-stone-800 dark:text-stone-200'}
                    >
                      {Budget.create(idea.estimatedPrice, currency).format()}
                    </span>
                  {:else}
                    <span class="text-stone-400 dark:text-stone-500">—</span>
                  {/if}
                </td>
                <td class="py-3.5 px-4 align-top">
                  {#if hasSafeUrl}
                    <a
                      href={idea.purchaseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      class="inline-flex items-center gap-1 text-xs font-medium text-rose-700 dark:text-amber-300 hover:underline"
                    >
                      <span>Abrir</span>
                      <ExternalLink class="w-3.5 h-3.5" />
                    </a>
                  {:else}
                    <span class="text-xs text-stone-400 dark:text-stone-500">—</span>
                  {/if}
                </td>
                <td class="py-3.5 px-4 align-top text-right">
                  <div class="inline-flex items-center gap-1">
                    {#if isConfirmingDelete}
                      <button
                        type="button"
                        disabled={persistWishlistMutation.isPending}
                        onclick={() => void handleDeleteIdea(idea.id)}
                        class="p-1.5 rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors"
                        title="Confirmar eliminación"
                        aria-label="Confirmar eliminación de {idea.title}"
                      >
                        <Check class="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={persistWishlistMutation.isPending}
                        onclick={() => {
                          confirmingDeleteIdeaId = null;
                        }}
                        class="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors"
                        title="Cancelar"
                        aria-label="Cancelar eliminación"
                      >
                        <X class="w-3.5 h-3.5" />
                      </button>
                    {:else}
                      <button
                        type="button"
                        disabled={persistWishlistMutation.isPending}
                        onclick={() => {
                          confirmingDeleteIdeaId = null;
                          editingIdea = idea;
                          modalOpen = true;
                        }}
                        class="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:text-rose-700 dark:hover:text-amber-300 hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors"
                        title="Editar idea"
                        aria-label="Editar {idea.title}"
                      >
                        <Pencil class="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={persistWishlistMutation.isPending}
                        onclick={() => {
                          confirmingDeleteIdeaId = idea.id;
                        }}
                        class="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                        title="Eliminar idea"
                        aria-label="Eliminar {idea.title}"
                      >
                        <Trash2 class="w-3.5 h-3.5" />
                      </button>
                    {/if}
                  </div>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  {/if}

  <!-- Personal Bio & Avoided Items ("Malas ideas / Evitar") -->
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
    <form
      onsubmit={handleSaveBio}
      class="lg:col-span-6 atelier-card rounded-2xl p-5 space-y-3"
    >
      <div class="flex items-center justify-between gap-2">
        <label
          for="wishlist-bio"
          class="inline-flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-stone-100"
        >
          <User class="w-4 h-4 text-rose-700 dark:text-amber-300" />
          <span>Sobre mí (tallas, estilo y gustos)</span>
        </label>
        <span class="text-[11px] font-mono tabular-nums text-stone-400 dark:text-stone-500">
          {bio.length}/{VALIDATION_LIMITS.BIO_MAX}
        </span>
      </div>
      <textarea
        id="wishlist-bio"
        rows={3}
        maxlength={VALIDATION_LIMITS.BIO_MAX}
        bind:value={bio}
        placeholder="Ej. Uso talla M en poleras, me gusta el café en grano, lectura de ciencia ficción y colores neutros."
        class="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-amber-400 focus:outline-none resize-none"
      ></textarea>
      <div class="flex justify-end">
        <button
          type="submit"
          disabled={persistWishlistMutation.isPending}
          class="px-4 py-2 rounded-lg border border-stone-300 dark:border-slate-700 bg-stone-50 dark:bg-slate-950 text-xs font-semibold text-stone-800 dark:text-stone-100 hover:border-rose-300 dark:hover:border-amber-400/50 transition-colors disabled:opacity-50"
        >
          {persistWishlistMutation.isPending ? 'Guardando...' : 'Guardar descripción'}
        </button>
      </div>
    </form>

    <div class="lg:col-span-6 atelier-card rounded-2xl p-5 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <label
          for="wishlist-avoid-input"
          class="inline-flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-stone-100"
        >
          <Ban class="w-4 h-4 text-amber-700 dark:text-amber-300" />
          <span>Malas ideas / Lo que prefiero evitar</span>
        </label>
        <span class="text-[11px] font-mono tabular-nums text-stone-400 dark:text-stone-500">
          {avoidItems.length}/{VALIDATION_LIMITS.AVOID_ITEMS_MAX}
        </span>
      </div>

      <form onsubmit={handleAddAvoidItem} class="flex gap-2">
        <input
          id="wishlist-avoid-input"
          type="text"
          maxlength={VALIDATION_LIMITS.AVOID_ITEM_MAX}
          bind:value={newAvoidItem}
          placeholder="Ej. Alergia a nueces, color amarillo, tazas..."
          class="flex-1 px-3.5 py-2 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-amber-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={persistWishlistMutation.isPending || avoidItems.length >= VALIDATION_LIMITS.AVOID_ITEMS_MAX}
          class="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
        >
          Agregar
        </button>
      </form>

      {#if avoidItems.length === 0}
        <p class="text-xs text-stone-500 dark:text-stone-400 pt-1">
          Anota alergias, cosas que ya tienes repetidas o estilos que prefieres evitar para orientar mejor a tu amigo secreto.
        </p>
      {:else}
        <ul class="flex flex-wrap gap-2 pt-1" aria-label="Cosas que prefieres evitar">
          {#each avoidItems as item (item)}
            <li class="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs font-medium text-amber-900 dark:text-amber-200">
              <span>{item}</span>
              <button
                type="button"
                disabled={persistWishlistMutation.isPending}
                onclick={() => void handleRemoveAvoidItem(item)}
                class="min-w-6 min-h-6 inline-flex items-center justify-center rounded-full hover:bg-amber-200/70 dark:hover:bg-amber-900/60 transition-colors"
                aria-label="Quitar {item}"
                title="Quitar"
              >
                <X class="w-3 h-3" />
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  </div>

  <!-- Reusable Create / Edit Gift Idea Dialog -->
  <GiftIdeaModal
    isOpen={modalOpen}
    editingIdea={editingIdea}
    {maxBudget}
    {currency}
    submitting={persistWishlistMutation.isPending}
    onClose={() => {
      modalOpen = false;
      editingIdea = null;
    }}
    onSave={handleSaveIdea}
  />
</div>
