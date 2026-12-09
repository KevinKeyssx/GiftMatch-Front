<script lang="ts">
  import { createMutation, useQueryClient } from '@tanstack/svelte-query';
  import { AlertCircle, CheckCircle2, Mail, Plus, Send, Trash2 } from 'lucide-svelte';
  import type {
    ReminderScope,
    ReminderType,
  } from '../../domain/constants/ValidationConstraints.ts';
  import type { EmailReminder } from '../../domain/entities/EmailReminder.ts';
  import type { GiftWishlist } from '../../domain/entities/GiftWishlist.ts';
  import type { ParticipantMembership } from '../../domain/entities/ParticipantMembership.ts';
  import type { SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
  import { invalidateSessionDetailQueries } from '#lib/queries/keys.ts';
  import { getServices } from '#lib/stores/services.ts';
  import DatePicker from './ui/DatePicker.svelte';
  import Select, { type SelectOption } from './ui/Select.svelte';

  const SCOPE_OPTIONS: readonly SelectOption[] = [
    { value: 'all_participants', label: 'Todos los participantes' },
    { value: 'missing_wishlist', label: 'Solo quienes faltan por poner regalo' },
  ];

  const TYPE_OPTIONS: readonly SelectOption[] = [
    { value: 'custom', label: 'Personalizado' },
    { value: 'wishlist_nudge', label: 'Completar regalo sugerido' },
    { value: 'draw_ready', label: 'Aviso de sorteo listo' },
    { value: 'event_countdown', label: 'Cuenta regresiva del evento' },
  ];

  interface Props {
    session: SecretSantaSession;
    adminUid: string;
    participants: readonly ParticipantMembership[];
    wishlists: readonly GiftWishlist[];
    reminders: readonly EmailReminder[];
  }

  let { session, adminUid, participants, wishlists, reminders }: Props = $props();

  const services = getServices();
  const queryClient = useQueryClient();

  let showCreate = $state(false);
  let subject = $state('');
  let message = $state('');
  let scheduledFor = $state('');
  let recipientScope = $state<ReminderScope>('all_participants');
  let type = $state<ReminderType>('custom');
  let dispatchingId = $state<string | null>(null);
  let deletingId = $state<string | null>(null);
  let feedback = $state<{ type: 'success' | 'error'; text: string } | null>(null);

  $effect(() => {
    scheduledFor = session.props.eventDate;
  });

  const TYPE_LABELS: Record<ReminderType, string> = {
    wishlist_nudge: 'Completar regalo sugerido',
    draw_ready: 'Aviso de sorteo listo',
    event_countdown: 'Cuenta regresiva del evento',
    custom: 'Personalizado',
  };

  const STATUS_META: Record<string, { label: string; className: string }> = {
    scheduled: { label: 'Programado', className: 'text-amber-700 dark:text-amber-400' },
    sent: { label: 'Enviado', className: 'text-emerald-700 dark:text-emerald-400' },
    failed: { label: 'Con error', className: 'text-red-700 dark:text-red-400' },
  };

  const createReminderMutation = createMutation(() => ({
    mutationFn: async () => {
      await services.manageRemindersUseCase.createReminder({
        sessionId: session.id,
        adminUid,
        type,
        subject,
        message,
        scheduledFor,
        recipientScope,
        recipientCount: participants.length,
      });
    },
    onSuccess: async () => {
      subject = '';
      message = '';
      showCreate = false;
      feedback = { type: 'success', text: 'Recordatorio programado correctamente.' };
      await invalidateSessionDetailQueries(queryClient, session.id, adminUid);
    },
    onError: (err) => {
      feedback = {
        type: 'error',
        text: err instanceof Error ? err.message : 'No se pudo programar el recordatorio.',
      };
    },
  }));

  const dispatchReminderMutation = createMutation(() => ({
    mutationFn: async (reminder: EmailReminder) => {
      dispatchingId = reminder.props.id;
      return services.manageRemindersUseCase.dispatchNow({
        session,
        reminder,
        participants,
        wishlists,
      });
    },
    onSuccess: async (result) => {
      feedback = { type: 'success', text: result.infoMessage };
      await invalidateSessionDetailQueries(queryClient, session.id, adminUid);
    },
    onError: async (err) => {
      feedback = {
        type: 'error',
        text: err instanceof Error ? err.message : 'No se pudo enviar el recordatorio.',
      };
      await invalidateSessionDetailQueries(queryClient, session.id, adminUid);
    },
    onSettled: () => {
      dispatchingId = null;
    },
  }));

  const deleteReminderMutation = createMutation(() => ({
    mutationFn: async (reminderId: string) => {
      deletingId = reminderId;
      await services.manageRemindersUseCase.deleteReminder(session.id, reminderId);
    },
    onSuccess: async () => {
      await invalidateSessionDetailQueries(queryClient, session.id, adminUid);
    },
    onError: (err) => {
      feedback = {
        type: 'error',
        text: err instanceof Error ? err.message : 'No se pudo eliminar el recordatorio.',
      };
    },
    onSettled: () => {
      deletingId = null;
    },
  }));

  function handleCreate(e: SubmitEvent): void {
    e.preventDefault();
    feedback = null;
    createReminderMutation.mutate();
  }
</script>

<div class="space-y-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div>
      <h2 class="font-display text-2xl font-semibold text-stone-900 dark:text-stone-50">
        Recordatorios por correo electrónico
      </h2>
      <p class="text-sm text-stone-600 dark:text-stone-400 mt-1">
        Cada sesión programa avisos automáticos para recordar el regalo sugerido y la fecha del intercambio. Puedes enviarlos manualmente en cualquier momento.
      </p>
    </div>

    <button
      type="button"
      onclick={() => {
        showCreate = !showCreate;
      }}
      class="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-stone-800 dark:text-stone-200 hover:border-rose-300 dark:hover:border-amber-400/50 transition-colors"
    >
      <Plus class="w-4 h-4" />
      <span>{showCreate ? 'Ocultar formulario' : 'Nuevo recordatorio'}</span>
    </button>
  </div>

  {#if feedback}
    <div
      role="status"
      class="flex items-start gap-2.5 p-3.5 rounded-xl border text-sm {feedback.type === 'success'
        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/70 text-emerald-800 dark:text-emerald-300'
        : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-300'}"
    >
      {#if feedback.type === 'success'}
        <CheckCircle2 class="w-4 h-4 shrink-0 mt-0.5" />
      {:else}
        <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
      {/if}
      <span>{feedback.text}</span>
    </div>
  {/if}

  {#if showCreate}
    <form
      onsubmit={handleCreate}
      class="atelier-card rounded-2xl p-5 space-y-4"
    >
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
        <div>
          <DatePicker
            id="rem-date"
            label="Fecha programada"
            required={true}
            bind:value={scheduledFor}
          />
        </div>

        <div>
          <label
            for="rem-scope"
            class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5"
          >
            Destinatarios
          </label>
          <Select
            id="rem-scope"
            ariaLabel="Destinatarios"
            value={recipientScope}
            options={SCOPE_OPTIONS}
            onValueChange={( next ) => {
              recipientScope = next as ReminderScope;
            }}
          />
        </div>

        <div>
          <label
            for="rem-type"
            class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5"
          >
            Motivo
          </label>
          <Select
            id="rem-type"
            ariaLabel="Motivo"
            value={type}
            options={TYPE_OPTIONS}
            onValueChange={( next ) => {
              type = next as ReminderType;
            }}
          />
        </div>
      </div>

      <div>
        <label
          for="rem-subject"
          class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
        >
          Asunto del correo
        </label>
        <input
          id="rem-subject"
          type="text"
          required
          maxlength={160}
          bind:value={subject}
          placeholder="Ej. Última semana para comprar el regalo de {session.title}"
          class="w-full px-3.5 py-2 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-rose-400 focus:outline-none"
        />
      </div>

      <div>
        <label
          for="rem-message"
          class="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1"
        >
          Mensaje
        </label>
        <textarea
          id="rem-message"
          rows={3}
          required
          maxlength={1200}
          bind:value={message}
          placeholder="Escribe un recordatorio claro para todo el grupo."
          class="w-full px-3.5 py-2 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-950/70 text-sm text-stone-900 dark:text-stone-100 focus:border-rose-600 dark:focus:border-rose-400 focus:outline-none resize-none"
        ></textarea>
      </div>

      <div class="flex justify-end">
        <button
          type="submit"
          disabled={createReminderMutation.isPending}
          class="cta-sheen px-5 py-2 rounded-lg bg-gradient-to-r from-rose-700 via-rose-600 to-amber-600 text-white text-sm font-medium hover:brightness-110 transition-all disabled:opacity-60"
        >
          {createReminderMutation.isPending ? 'Guardando...' : 'Programar recordatorio'}
        </button>
      </div>
    </form>
  {/if}

  {#if reminders.length === 0}
    <div class="rounded-2xl bg-white dark:bg-slate-900/90 border border-stone-200/90 dark:border-slate-800 p-8 text-center">
      <Mail class="w-7 h-7 text-stone-400 dark:text-stone-500 mx-auto mb-2" />
      <p class="text-sm text-stone-600 dark:text-stone-400">
        No hay recordatorios programados en esta sesión.
      </p>
    </div>
  {:else}
    <div class="space-y-3">
      {#each reminders as reminder (reminder.props.id)}
        {@const st = STATUS_META[reminder.props.status] ?? STATUS_META.scheduled}
        <div class="atelier-card atelier-card-hover rounded-2xl p-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div class="space-y-1.5 min-w-0">
            <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
              <span class="font-mono font-medium text-stone-800 dark:text-stone-200 tabular-nums">
                {reminder.props.scheduledFor}
              </span>
              <span class="text-stone-300 dark:text-slate-700">·</span>
              <span class="text-stone-600 dark:text-stone-400">
                {TYPE_LABELS[reminder.props.type]}
              </span>
              <span class="text-stone-300 dark:text-slate-700">·</span>
              <span class="font-medium {st.className}">{st.label}</span>
              {#if reminder.props.deliveryMode === 'preview_only' && reminder.props.status === 'sent'}
                <span class="text-stone-500 dark:text-stone-400">
                  (registrado sin proveedor SMTP/Resend)
                </span>
              {/if}
            </div>

            <h3 class="text-base font-semibold text-stone-900 dark:text-stone-50">
              {reminder.props.subject}
            </h3>
            <p class="text-sm text-stone-600 dark:text-stone-300 leading-relaxed whitespace-pre-line">
              {reminder.props.message}
            </p>
            <p class="text-xs text-stone-500 dark:text-stone-400 pt-1">
              Alcance:{' '}
              {reminder.props.recipientScope === 'missing_wishlist'
                ? 'Participantes sin regalo sugerido'
                : 'Todos los participantes'}
            </p>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={dispatchingId === reminder.props.id}
              onclick={() => {
                feedback = null;
                dispatchReminderMutation.mutate(reminder);
              }}
              class="cta-sheen inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-rose-700 via-rose-600 to-amber-600 text-white text-xs font-medium hover:brightness-110 transition-all disabled:opacity-60"
            >
              <Send class="w-3.5 h-3.5" />
              <span>
                {dispatchingId === reminder.props.id ? 'Enviando...' : 'Enviar ahora'}
              </span>
            </button>
            <button
              type="button"
              disabled={deletingId === reminder.props.id}
              onclick={() => {
                feedback = null;
                deleteReminderMutation.mutate(reminder.props.id);
              }}
              class="p-2 rounded-lg text-stone-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors disabled:opacity-40"
              title="Eliminar recordatorio"
              aria-label="Eliminar recordatorio"
            >
              <Trash2 class="w-4 h-4" />
            </button>
          </div>
        </div>
      {/each}
    </div>
  {/if}
</div>
