<script lang="ts">
  import { createMutation, useQueryClient } from '@tanstack/svelte-query';
  import { CalendarClock, ImagePlus, Loader2, Sparkles, Trash2, X } from 'lucide-svelte';
  import { fade, scale } from 'svelte/transition';
  import type { AuthenticatedUser } from '../../application/ports/IAuthService.ts';
  import {
    type BudgetMode,
    SUPPORTED_CURRENCIES,
    type SupportedCurrency,
  } from '../../domain/constants/ValidationConstraints.ts';
  import type { SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
  import { invalidateAllSessionQueries, invalidateWorkspaceQueries } from '#lib/queries/keys.ts';
  import { getServices } from '#lib/stores/services.ts';
  import { formatDateTimeEs } from '#lib/utils/dateFormat.ts';
  import DatePicker from './ui/DatePicker.svelte';
  import InputNumber from './ui/InputNumber.svelte';
  import Select, { type SelectOption } from './ui/Select.svelte';
  import TimePicker from './ui/TimePicker.svelte';

  const CURRENCY_OPTIONS: readonly SelectOption[] = SUPPORTED_CURRENCIES.map( ( curr ) => ({
    value : curr,
    label : curr,
  }) );

  interface Props {
    isOpen: boolean;
    editingSession: SecretSantaSession | null;
    user: AuthenticatedUser;
    onClose: () => void;
    onSaved: (sessionId: string) => void;
  }

  let { isOpen, editingSession, user, onClose, onSaved }: Props = $props();

  const services = getServices();
  const queryClient = useQueryClient();

  function defaultEventDate(): string {
    const target = new Date();
    target.setDate(target.getDate() + 14);
    return target.toISOString().slice(0, 10);
  }

  function defaultBaseForCurrency(curr: SupportedCurrency): number {
    switch (curr) {
      case 'MXN':
        return 500;
      case 'COP':
        return 90000;
      case 'ARS':
        return 30000;
      case 'CLP':
        return 25000;
      case 'PEN':
        return 100;
      case 'EUR':
        return 30;
      case 'USD':
      default:
        return 35;
    }
  }

  let title = $state('');
  let description = $state('');
  let eventDate = $state(defaultEventDate());
  let eventTime = $state('');
  let eventLocation = $state('');
  let backgroundImageUrl = $state('');
  let uploadingBackground = $state(false);
  let currency = $state<SupportedCurrency>('USD');
  let budgetMode = $state<BudgetMode>('auto');
  let baseBudgetAmount = $state(35);
  let customMaxBudget = $state(35);
  let expectedParticipants = $state(8);
  let includeAdminAsParticipant = $state(true);
  let remindersEnabled = $state(true);
  let reminderDaysBefore = $state(7);
  let formError = $state<string | null>(null);

  let isEditMode = $derived(editingSession !== null);

  $effect(() => {
    if (!isOpen) return;
    if (editingSession) {
      title = editingSession.props.title;
      description = editingSession.props.description;
      eventDate = editingSession.props.eventDate;
      eventTime = editingSession.props.eventTime;
      eventLocation = editingSession.props.eventLocation;
      backgroundImageUrl = editingSession.props.backgroundImageUrl;
      currency = editingSession.props.currency;
      budgetMode = editingSession.props.budgetMode;
      const roundedBase = Math.max(5, Math.round(editingSession.props.maxBudget / 5) * 5);
      baseBudgetAmount = roundedBase;
      customMaxBudget = editingSession.props.maxBudget;
      expectedParticipants = Math.max(3, editingSession.props.participantCount || 8);
      includeAdminAsParticipant = true;
      remindersEnabled = editingSession.props.remindersEnabled;
      reminderDaysBefore = editingSession.props.reminderDaysBefore;
    } else {
      title = '';
      description = '';
      eventDate = defaultEventDate();
      eventTime = '';
      eventLocation = '';
      backgroundImageUrl = '';
      currency = 'USD';
      budgetMode = 'auto';
      baseBudgetAmount = 35;
      customMaxBudget = 35;
      expectedParticipants = 8;
      includeAdminAsParticipant = true;
      remindersEnabled = true;
      reminderDaysBefore = 7;
    }
      formError = null;
      uploadingBackground = false;
    });

  let autoEstimate = $derived(
    services.budgetCalculator.calculateFromBase(
      baseBudgetAmount,
      currency,
      expectedParticipants,
    ),
  );

  const saveSessionMutation = createMutation(() => ({
    mutationFn: async (): Promise<string> => {
      if (editingSession) {
        await services.updateSessionUseCase.execute({
          session: editingSession,
          adminUid: user.uid,
          title,
          description,
          eventDate,
          eventTime,
          eventLocation,
          backgroundImageUrl,
          currency,
          budgetMode,
          baseBudgetAmount,
          customMaxBudget,
          expectedParticipants,
          remindersEnabled,
          reminderDaysBefore,
        });
        return editingSession.id;
      }

      const created = await services.createSessionUseCase.execute({
        title,
        description,
        eventDate,
        eventTime,
        eventLocation,
        backgroundImageUrl,
        currency,
        budgetMode,
        baseBudgetAmount,
        customMaxBudget,
        expectedParticipants,
        includeAdminAsParticipant,
        remindersEnabled,
        reminderDaysBefore,
        adminUid: user.uid,
        adminName: user.displayName,
        adminEmail: user.email,
      });
      return created.id;
    },
    onSuccess: async (savedSessionId) => {
      if (editingSession) {
        await invalidateAllSessionQueries(queryClient, {
          uid: user.uid,
          email: user.email,
          sessionId: savedSessionId,
        });
      } else {
        await invalidateWorkspaceQueries(queryClient, user.uid, user.email);
      }
      onSaved(savedSessionId);
      onClose();
    },
    onError: (err) => {
      formError =
        err instanceof Error
          ? err.message
          : isEditMode
            ? 'No se pudieron guardar los cambios de la sesión.'
            : 'No se pudo crear la sesión.';
    },
  }));

  async function handleBackgroundFileChange( e: Event & { currentTarget: HTMLInputElement } ): Promise<void> {
    const file = e.currentTarget.files?.[ 0 ];
    e.currentTarget.value = '';
    if ( !file ) return;

    uploadingBackground = true;
    formError = null;
    try {
      const uploadedUrl = await services.giftImageUploader.uploadGiftImage( file );
      backgroundImageUrl = uploadedUrl;
    } catch ( err ) {
      formError =
        err instanceof Error
          ? err.message
          : 'No se pudo subir la imagen de fondo.';
    } finally {
      uploadingBackground = false;
    }
  }

  function handleRemoveBackground(): void {
    backgroundImageUrl = '';
  }

  function handleCurrencyChange(nextCurrency: SupportedCurrency): void {
    currency = nextCurrency;
    if (!isEditMode) {
      const nextDefault = defaultBaseForCurrency(nextCurrency);
      baseBudgetAmount = nextDefault;
      customMaxBudget = nextDefault;
    }
  }

  function handleSubmit(e: SubmitEvent): void {
    e.preventDefault();
    formError = null;
    saveSessionMutation.mutate();
  }

  function handleKeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape' && isOpen && !saveSessionMutation.isPending) {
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
    aria-labelledby="session-dialog-title"
  >
    <div
      transition:scale={{ start: 0.96, duration: 180 }}
      class="atelier-card w-full max-w-xl rounded-3xl shadow-2xl my-8 overflow-hidden"
    >
      <div class="flex items-center justify-between px-6 py-4 border-b border-stone-200 dark:border-slate-800">
        <div>
          <h2
            id="session-dialog-title"
            class="font-display text-xl font-semibold text-stone-900 dark:text-stone-50"
          >
            {isEditMode ? 'Editar sesión de amigos secretos' : 'Nueva sesión de amigos secretos'}
          </h2>
          <p class="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            {isEditMode
              ? 'Actualiza los detalles, presupuesto máximo o recordatorios de este intercambio.'
              : 'Configura la fecha, el presupuesto automático y los recordatorios.'}
          </p>
        </div>
        <button
          type="button"
          onclick={onClose}
          disabled={saveSessionMutation.isPending}
          class="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="Cerrar diálogo"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <form onsubmit={handleSubmit} class="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
        {#if formError}
          <div
            role="alert"
            class="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/70 text-sm text-red-700 dark:text-red-300"
          >
            {formError}
          </div>
        {/if}

        <!-- Creation & last update audit fields when editing -->
        {#if isEditMode && editingSession}
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-stone-50 dark:bg-slate-950/60 border border-stone-200/80 dark:border-slate-800">
            <div class="flex items-start gap-2">
              <CalendarClock class="w-4 h-4 text-rose-700 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p class="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                  Fecha de creación
                </p>
                <p class="text-xs font-mono tabular-nums text-stone-800 dark:text-stone-200 mt-0.5">
                  {formatDateTimeEs(editingSession.props.createdAt)}
                </p>
              </div>
            </div>
            <div class="flex items-start gap-2">
              <CalendarClock class="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
              <div>
                <p class="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                  Última actualización
                </p>
                <p class="text-xs font-mono tabular-nums text-stone-800 dark:text-stone-200 mt-0.5">
                  {formatDateTimeEs(editingSession.props.updatedAt)}
                </p>
              </div>
            </div>
          </div>
        {/if}

        <div class="space-y-4">
          <div>
            <label
              for="session-title"
              class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5"
            >
              Nombre de la sesión
            </label>
            <input
              id="session-title"
              type="text"
              required
              minlength={2}
              maxlength={100}
              bind:value={title}
              placeholder="Ej. Intercambio Navidad Oficina 2026"
              class="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-rose-400 focus:outline-none"
            />
          </div>

          <div>
            <label
              for="session-desc"
              class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5"
            >
              Nota o reglas del grupo (opcional)
            </label>
            <textarea
              id="session-desc"
              rows={2}
              maxlength={500}
              bind:value={description}
              placeholder="Ej. Regalos hechos a mano bienvenidos. Entrega presencial a las 19:00."
              class="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-rose-400 focus:outline-none resize-none"
            ></textarea>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
            <div class="sm:col-span-5">
              <DatePicker
                id="session-date"
                label="Fecha del intercambio"
                required={true}
                bind:value={eventDate}
              />
            </div>

            <div class="sm:col-span-4">
              <TimePicker
                id="session-time"
                label="Hora (opcional)"
                bind:value={eventTime}
              />
            </div>

            <div class="sm:col-span-3">
              <label
                for="session-currency"
                class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5"
              >
                Moneda
              </label>
              <Select
                id="session-currency"
                ariaLabel="Moneda"
                value={currency}
                options={CURRENCY_OPTIONS}
                onValueChange={( next ) => handleCurrencyChange( next as SupportedCurrency )}
              />
            </div>
          </div>

          <div>
            <label
              for="session-location"
              class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5"
            >
              Lugar o enlace de reunión (opcional)
            </label>
            <input
              id="session-location"
              type="text"
              maxlength={300}
              bind:value={eventLocation}
              placeholder="Ej. Casa de Ana, Av. Central 123 o enlace de Google Maps / Meet"
              class="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-rose-400 focus:outline-none"
            />
          </div>

          <!-- Optional session banner background image -->
          <div>
            <span class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              Imagen de fondo de la sesión (opcional)
            </span>

            {#if backgroundImageUrl}
              <div class="relative rounded-2xl overflow-hidden border border-stone-200/90 dark:border-white/15 h-28 group">
                <img
                  src={backgroundImageUrl}
                  alt="Vista previa del fondo de la sesión"
                  class="w-full h-full object-cover object-center"
                />
                <div class="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent flex items-end justify-between gap-2 p-3">
                  <span class="text-[11px] font-medium text-white/90 truncate">
                    Fondo personalizado listo
                  </span>
                  <div class="flex items-center gap-2 shrink-0">
                    <label class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/90 dark:bg-slate-900/90 text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-white cursor-pointer transition-colors">
                      {#if uploadingBackground}
                        <Loader2 class="w-3.5 h-3.5 animate-spin text-rose-700 dark:text-amber-300" />
                        <span>Subiendo...</span>
                      {:else}
                        <ImagePlus class="w-3.5 h-3.5 text-rose-700 dark:text-amber-300" />
                        <span>Cambiar</span>
                      {/if}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onchange={handleBackgroundFileChange}
                        disabled={uploadingBackground || saveSessionMutation.isPending}
                        class="sr-only"
                      />
                    </label>
                    <button
                      type="button"
                      onclick={handleRemoveBackground}
                      disabled={uploadingBackground || saveSessionMutation.isPending}
                      class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600/90 text-xs font-medium text-white hover:bg-red-600 transition-colors cursor-pointer disabled:opacity-50"
                      aria-label="Quitar imagen de fondo"
                    >
                      <Trash2 class="w-3.5 h-3.5" />
                      <span>Quitar</span>
                    </button>
                  </div>
                </div>
              </div>
            {:else}
              <label class="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-dashed border-stone-300 dark:border-white/15 bg-stone-50/75 dark:bg-slate-950/60 hover:border-rose-400/70 dark:hover:border-amber-400/50 transition-colors cursor-pointer">
                <div class="flex items-center gap-2.5 min-w-0">
                  {#if uploadingBackground}
                    <Loader2 class="w-4 h-4 shrink-0 animate-spin text-rose-700 dark:text-amber-300" />
                  {:else}
                    <ImagePlus class="w-4 h-4 shrink-0 text-rose-700 dark:text-amber-300" />
                  {/if}
                  <div class="min-w-0">
                    <p class="text-xs font-medium text-stone-700 dark:text-stone-200 truncate">
                      {uploadingBackground ? 'Optimizando y subiendo fondo...' : 'Subir imagen de fondo'}
                    </p>
                    <p class="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                      JPG, PNG, WebP o GIF (máx. 2 MB). Si no eliges ninguna, se mantiene el estilo clásico.
                    </p>
                  </div>
                </div>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onchange={handleBackgroundFileChange}
                  disabled={uploadingBackground || saveSessionMutation.isPending}
                  class="sr-only"
                />
              </label>
            {/if}
          </div>
        </div>

        <!-- Budget section -->
        <div class="pt-4 border-t border-stone-200 dark:border-slate-800 space-y-4">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-semibold text-stone-700 dark:text-stone-300">
              Presupuesto máximo por regalo
            </span>
            <div class="inline-flex rounded-lg border border-stone-200 dark:border-slate-700 p-0.5 bg-stone-50 dark:bg-slate-950">
              <button
                type="button"
                onclick={() => {
                  budgetMode = 'auto';
                }}
                class="px-3 py-1 rounded-md text-xs font-medium transition-colors {budgetMode === 'auto'
                  ? 'bg-white dark:bg-slate-800 text-rose-700 dark:text-amber-300 shadow-xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'}"
              >
                Automático
              </button>
              <button
                type="button"
                onclick={() => {
                  budgetMode = 'custom';
                }}
                class="px-3 py-1 rounded-md text-xs font-medium transition-colors {budgetMode === 'custom'
                  ? 'bg-white dark:bg-slate-800 text-rose-700 dark:text-amber-300 shadow-xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'}"
              >
                Manual
              </button>
            </div>
          </div>

          {#if budgetMode === 'auto'}
            <div class="space-y-3 rounded-xl bg-rose-50/50 dark:bg-slate-950/60 border border-rose-200/70 dark:border-slate-800 p-4">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    for="base-budget-amount"
                    class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
                  >
                    Monto base ({currency}, de 5 en 5)
                  </label>
                  <InputNumber
                    id="base-budget-amount"
                    min={5}
                    max={1000000}
                    step={5}
                    bind:value={baseBudgetAmount}
                  />
                </div>
                <div>
                  <label
                    for="expected-participants"
                    class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
                  >
                    Participantes estimados
                  </label>
                  <InputNumber
                    id="expected-participants"
                    min={3}
                    max={50}
                    step={1}
                    bind:value={expectedParticipants}
                  />
                </div>
              </div>
              <div class="flex items-center justify-between pt-2 border-t border-rose-200/60 dark:border-slate-800">
                <div class="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-400">
                  <Sparkles class="w-3.5 h-3.5 text-rose-700 dark:text-amber-400" />
                  <span>{autoEstimate.rationale}</span>
                </div>
                <span class="font-mono text-base font-semibold text-rose-800 dark:text-amber-300 tabular-nums">
                  {autoEstimate.budget.format()}
                </span>
              </div>
            </div>
          {:else}
            <div>
              <label
                for="custom-max-budget"
                class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5"
              >
                Monto máximo ({currency})
              </label>
              <InputNumber
                id="custom-max-budget"
                min={1}
                max={1000000}
                step={5}
                required={true}
                bind:value={customMaxBudget}
              />
            </div>
          {/if}
        </div>

        <!-- Participation & automatic email reminders -->
        <div class="pt-4 border-t border-stone-200 dark:border-slate-800 space-y-3">
          {#if !isEditMode}
            <label class="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                bind:checked={includeAdminAsParticipant}
                class="mt-0.5 rounded border-stone-300 dark:border-slate-600 accent-rose-700"
              />
              <span class="text-sm text-stone-700 dark:text-stone-300">
                Incluirme automáticamente como participante del sorteo ({user.email})
              </span>
            </label>
          {/if}

          <label class="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              bind:checked={remindersEnabled}
              class="mt-0.5 rounded border-stone-300 dark:border-slate-600 accent-rose-700"
            />
            <span class="text-sm text-stone-700 dark:text-stone-300">
              Programar recordatorios automáticos por correo electrónico para este evento
            </span>
          </label>

          {#if remindersEnabled}
            <div class="pl-7">
              <label
                for="reminder-days"
                class="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1"
              >
                Primer aviso automático (días antes de la fecha del intercambio)
              </label>
              <InputNumber
                id="reminder-days"
                min={1}
                max={60}
                step={1}
                className="w-44"
                bind:value={reminderDaysBefore}
              />
            </div>
          {/if}
        </div>

        <div class="pt-4 flex items-center justify-end gap-3 border-t border-stone-200 dark:border-slate-800">
          <button
            type="button"
            onclick={onClose}
            disabled={saveSessionMutation.isPending || uploadingBackground}
            class="px-4 py-2 rounded-lg text-sm font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saveSessionMutation.isPending || uploadingBackground}
            class="cta-sheen px-5 py-2.5 rounded-lg bg-linear-to-r from-rose-700 via-rose-600 to-amber-600 text-white text-sm font-medium hover:brightness-110 transition-all disabled:opacity-60"
          >
            {#if saveSessionMutation.isPending}
              {isEditMode ? 'Guardando cambios...' : 'Creando sesión...'}
            {:else}
              {isEditMode ? 'Guardar cambios' : 'Crear sesión'}
            {/if}
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}
