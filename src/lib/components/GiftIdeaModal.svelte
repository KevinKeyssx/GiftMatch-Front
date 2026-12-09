<script lang="ts">
  import { AlertCircle, ExternalLink, ImagePlus, Loader2, Save, Trash2, X } from 'lucide-svelte';
  import { fade, scale } from 'svelte/transition';
  import type { GiftIdeaInput } from '../../application/use-cases/UpdateGiftWishlistUseCase.ts';
  import {
    type SupportedCurrency,
    VALIDATION_LIMITS,
  } from '../../domain/constants/ValidationConstraints.ts';
  import type { GiftIdea } from '../../domain/entities/GiftWishlist.ts';
  import { Budget } from '../../domain/value-objects/Budget.ts';
  import { SafeUrl } from '../../domain/value-objects/SafeUrl.ts';
  import InputNumber from './ui/InputNumber.svelte';
  import { getServices } from '#lib/stores/services.ts';

  interface Props {
    isOpen: boolean;
    editingIdea: GiftIdea | null;
    maxBudget: number;
    currency: SupportedCurrency;
    submitting: boolean;
    onClose: () => void;
    onSave: (ideaInput: GiftIdeaInput) => Promise<void>;
  }

  let { isOpen, editingIdea, maxBudget, currency, submitting, onClose, onSave }: Props = $props();

  const services = getServices();

  let title = $state('');
  let description = $state('');
  let purchaseUrl = $state('');
  let estimatedPrice = $state<number | null>( null );
  let sizeOrNotes = $state('');
  let imageUrls = $state<string[]>([]);
  let uploadingImages = $state(false);
  let error = $state<string | null>(null);
  let fileInputEl = $state<HTMLInputElement | null>(null);

  let isEditMode = $derived(editingIdea !== null);
  let formattedMaxBudget = $derived(Budget.create(maxBudget, currency).format());
  let numericPrice = $derived(Number(estimatedPrice) || 0);
  let exceedsBudget = $derived(numericPrice > 0 && numericPrice > maxBudget);
  let urlPreviewValid = $derived(SafeUrl.isSafeForRender(purchaseUrl));
  let remainingImageSlots = $derived(VALIDATION_LIMITS.MAX_GIFT_IMAGES_PER_IDEA - imageUrls.length);

  $effect(() => {
    if (!isOpen) return;
    if (editingIdea) {
      title = editingIdea.title;
      description = editingIdea.description;
      purchaseUrl = editingIdea.purchaseUrl;
      estimatedPrice = editingIdea.estimatedPrice > 0 ? editingIdea.estimatedPrice : null;
      sizeOrNotes = editingIdea.sizeOrNotes;
      imageUrls = [...(editingIdea.imageUrls ?? [])];
    } else {
      title = '';
      description = '';
      purchaseUrl = '';
      estimatedPrice = null;
      sizeOrNotes = '';
      imageUrls = [];
    }
    error = null;
  });

  async function handleFileSelection(e: Event): Promise<void> {
    const input = e.currentTarget as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length === 0) return;

    const availableSlots = VALIDATION_LIMITS.MAX_GIFT_IMAGES_PER_IDEA - imageUrls.length;
    if (availableSlots <= 0) {
      error = `Solo puedes subir hasta ${VALIDATION_LIMITS.MAX_GIFT_IMAGES_PER_IDEA} imágenes por idea.`;
      return;
    }

    const filesToUpload = files.slice(0, availableSlots);
    const ignoredOverflow = files.length > availableSlots;

    uploadingImages = true;
    error = null;
    try {
      const uploadedUrls: string[] = [];
      for (const file of filesToUpload) {
        const uploadedUrl = await services.giftImageUploader.uploadGiftImage(file);
        uploadedUrls.push(uploadedUrl);
      }
      imageUrls = [...imageUrls, ...uploadedUrls].slice(
        0,
        VALIDATION_LIMITS.MAX_GIFT_IMAGES_PER_IDEA,
      );
      if (ignoredOverflow) {
        error = `Se subieron las primeras ${filesToUpload.length} imágenes (máximo ${VALIDATION_LIMITS.MAX_GIFT_IMAGES_PER_IDEA} por idea).`;
      }
    } catch (err) {
      error = err instanceof Error ? err.message : 'No se pudo subir la imagen seleccionada.';
    } finally {
      uploadingImages = false;
    }
  }

  function handleRemoveImage(index: number): void {
    imageUrls = imageUrls.filter((_, idx) => idx !== index);
  }

  async function handleSubmit(e: SubmitEvent): Promise<void> {
    e.preventDefault();
    if (uploadingImages) return;
    error = null;

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      error = 'Indica el nombre o título de la idea de regalo.';
      return;
    }

    try {
      await onSave({
        id: editingIdea?.id,
        title: trimmedTitle,
        description: description.trim(),
        purchaseUrl: purchaseUrl.trim(),
        estimatedPrice: Number(estimatedPrice) || 0,
        sizeOrNotes: sizeOrNotes.trim(),
        imageUrls,
      });
    } catch (err) {
      error = err instanceof Error ? err.message : 'No se pudo guardar la idea de regalo.';
    }
  }

  function handleKeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape' && isOpen && !submitting && !uploadingImages) {
      onClose();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if isOpen}
  <div
    transition:fade={{ duration: 150 }}
    class="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 dark:bg-black/75 backdrop-blur-xs p-4 overflow-y-auto"
    role="dialog"
    aria-modal="true"
    aria-labelledby="gift-idea-modal-title"
  >
    <div
      transition:scale={{ start: 0.96, duration: 180 }}
      class="atelier-card w-full max-w-lg rounded-3xl shadow-2xl my-6 overflow-hidden"
    >
      <div class="flex items-center justify-between px-6 py-4 border-b border-stone-200 dark:border-slate-800">
        <div>
          <h2
            id="gift-idea-modal-title"
            class="font-display text-xl font-semibold text-stone-900 dark:text-stone-50"
          >
            {isEditMode ? 'Editar idea de regalo' : 'Nueva idea de regalo'}
          </h2>
          <p class="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Presupuesto máximo de la sesión:{' '}
            <span class="font-mono font-medium tabular-nums text-rose-700 dark:text-amber-300">
              {formattedMaxBudget}
            </span>
          </p>
        </div>
        <button
          type="button"
          onclick={onClose}
          disabled={submitting || uploadingImages}
          class="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
          aria-label="Cerrar diálogo"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <form onsubmit={handleSubmit} class="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
        {#if error}
          <div
            role="alert"
            class="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/70 text-sm text-red-700 dark:text-red-300"
          >
            <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        {/if}

        <div>
          <label
            for="idea-title-input"
            class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5"
          >
            Regalo que te gustaría recibir
          </label>
          <input
            id="idea-title-input"
            type="text"
            required
            maxlength={120}
            bind:value={title}
            placeholder="Ej. Cafetera prensa francesa de vidrio borosilicato 600 ml"
            class="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-rose-400 focus:outline-none"
          />
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              for="idea-price-input"
              class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5"
            >
              Precio estimado ({currency}, opcional)
            </label>
            <InputNumber
              id="idea-price-input"
              min={0}
              step={1}
              allowDecimal={true}
              nullable={true}
              bind:value={estimatedPrice}
              placeholder="Ej. {maxBudget}"
            />
            {#if exceedsBudget}
              <p class="text-xs text-amber-700 dark:text-amber-300 mt-1">
                Supera el presupuesto máximo sugerido ({formattedMaxBudget}).
              </p>
            {/if}
          </div>

          <div>
            <label
              for="idea-notes-input"
              class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5"
            >
              Talla, color o preferencia (opcional)
            </label>
            <input
              id="idea-notes-input"
              type="text"
              maxlength={160}
              bind:value={sizeOrNotes}
              placeholder="Ej. Color burdeos o negro mate, talla M"
              class="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-rose-400 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            for="idea-url-input"
            class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5"
          >
            Enlace directo a la tienda de compra (opcional)
          </label>
          <input
            id="idea-url-input"
            type="url"
            maxlength={500}
            bind:value={purchaseUrl}
            placeholder="https://tienda.ejemplo.com/producto"
            class="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm font-mono text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-rose-400 focus:outline-none"
          />
          <div class="flex items-center justify-between mt-1.5 gap-2">
            <p class="text-xs text-stone-500 dark:text-stone-400">
              Solo se permiten enlaces seguros que comiencen con https:// o http://.
            </p>
            {#if urlPreviewValid}
              <a
                href={purchaseUrl.trim()}
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1 text-xs font-medium text-rose-700 dark:text-amber-300 hover:underline shrink-0"
              >
                <span>Probar enlace</span>
                <ExternalLink class="w-3 h-3" />
              </a>
            {/if}
          </div>
        </div>

        <!-- Reference Images Upload (max 3) -->
        <div>
          <div class="flex items-center justify-between mb-1.5">
            <span class="block text-xs font-medium text-stone-700 dark:text-stone-300">
              Imágenes de referencia (opcional)
            </span>
            <span class="text-xs font-mono tabular-nums text-stone-500 dark:text-stone-400">
              {imageUrls.length} / {VALIDATION_LIMITS.MAX_GIFT_IMAGES_PER_IDEA} máx.
            </span>
          </div>

          <input
            bind:this={fileInputEl}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            onchange={handleFileSelection}
            class="hidden"
          />

          <div class="grid grid-cols-3 gap-2.5">
            {#each imageUrls as imgUrl, idx (imgUrl + idx)}
              <div class="relative aspect-square rounded-xl overflow-hidden border border-stone-200 dark:border-slate-700 bg-stone-100 dark:bg-slate-800 group">
                <img
                  src={imgUrl}
                  alt="Referencia {idx + 1}"
                  class="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onclick={() => handleRemoveImage(idx)}
                  disabled={submitting || uploadingImages}
                  aria-label="Eliminar imagen {idx + 1}"
                  class="absolute top-1.5 right-1.5 p-1 rounded-md bg-stone-950/70 text-white hover:bg-red-600 transition-colors"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
              </div>
            {/each}

            {#if remainingImageSlots > 0}
              <button
                type="button"
                onclick={() => fileInputEl?.click()}
                disabled={submitting || uploadingImages}
                class="aspect-square rounded-xl border border-dashed border-stone-300 dark:border-slate-700 bg-stone-50/80 dark:bg-slate-950/50 hover:border-rose-400 dark:hover:border-rose-500/60 hover:bg-rose-50/40 dark:hover:bg-rose-950/20 flex flex-col items-center justify-center gap-1.5 text-stone-500 dark:text-stone-400 hover:text-rose-700 dark:hover:text-rose-300 transition-colors disabled:opacity-50"
              >
                {#if uploadingImages}
                  <Loader2 class="w-5 h-5 animate-spin" />
                  <span class="text-[11px] font-medium">Subiendo...</span>
                {:else}
                  <ImagePlus class="w-5 h-5" />
                  <span class="text-[11px] font-medium">Subir foto</span>
                {/if}
              </button>
            {/if}
          </div>

          <p class="text-[11px] text-stone-500 dark:text-stone-400 mt-1.5">
            JPG, PNG, WebP o GIF · Máximo 2 MB por imagen y hasta {VALIDATION_LIMITS.MAX_GIFT_IMAGES_PER_IDEA} fotos por idea.
          </p>
        </div>

        <div>
          <label
            for="idea-desc-input"
            class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5"
          >
            Detalles adicionales o indicaciones (opcional)
          </label>
          <textarea
            id="idea-desc-input"
            rows={3}
            maxlength={600}
            bind:value={description}
            placeholder="Agrega referencias, marca sugerida o indicaciones para facilitar la compra."
            class="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-rose-400 focus:outline-none resize-none"
          ></textarea>
        </div>

        <div class="pt-3 flex items-center justify-end gap-3 border-t border-stone-200 dark:border-slate-800">
          <button
            type="button"
            onclick={onClose}
            disabled={submitting || uploadingImages}
            class="px-4 py-2 rounded-lg text-sm font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting || uploadingImages}
            class="cta-sheen inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-rose-700 via-rose-600 to-amber-600 text-white text-sm font-medium hover:brightness-110 transition-all disabled:opacity-60"
          >
            <Save class="w-4 h-4" />
            <span>
              {submitting
                ? 'Guardando...'
                : uploadingImages
                  ? 'Subiendo imagen...'
                  : isEditMode
                    ? 'Guardar cambios'
                    : 'Agregar idea'}
            </span>
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}
