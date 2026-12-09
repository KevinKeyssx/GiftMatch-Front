import { ReminderScope, ReminderType } from '../constants/ValidationConstraints.ts';

export interface ScheduledReminderBlueprint {
  readonly type: ReminderType;
  readonly subject: string;
  readonly message: string;
  readonly scheduledFor: string; // YYYY-MM-DD
  readonly recipientScope: ReminderScope;
}

/**
 * Pure domain service that generates an automatic schedule of email reminders
 * anchored to the Secret Santa event date.
 */
export class ReminderScheduleFactory {
  private subtractDays(isoDate: string, days: number): string {
    const [year, month, day] = isoDate.split('-').map(Number);
    const date = new Date(Date.UTC(year, (month || 1) - 1, day || 1));
    date.setUTCDate(date.getUTCDate() - days);
    const todayIso = new Date().toISOString().slice(0, 10);
    const computed = date.toISOString().slice(0, 10);
    return computed < todayIso ? todayIso : computed;
  }

  public buildDefaultSchedule(params: {
    sessionTitle: string;
    eventDate: string;
    formattedBudget: string;
    reminderDaysBefore: number;
  }): ScheduledReminderBlueprint[] {
    const { sessionTitle, eventDate, formattedBudget, reminderDaysBefore } = params;
    const primaryLeadDays = Math.max(2, reminderDaysBefore);
    const wishlistDays = Math.max(primaryLeadDays + 2, 5);

    return [
      {
        type: 'wishlist_nudge',
        subject: `Actualiza tu regalo deseado — ${sessionTitle}`,
        message: `Hola, recuerda entrar a GiftMatch y agregar tu regalo esperado con enlace directo de compra para "${sessionTitle}". El presupuesto máximo acordado es de ${formattedBudget}.`,
        scheduledFor: this.subtractDays(eventDate, wishlistDays),
        recipientScope: 'missing_wishlist',
      },
      {
        type: 'event_countdown',
        subject: `Faltan pocos días para ${sessionTitle}`,
        message: `¡El intercambio "${sessionTitle}" está programado para el ${eventDate}! Revisa tu sobre secreto privado y confirma el enlace de compra dentro del límite de ${formattedBudget}.`,
        scheduledFor: this.subtractDays(eventDate, primaryLeadDays),
        recipientScope: 'all_participants',
      },
      {
        type: 'event_countdown',
        subject: `¡Mañana es el intercambio de ${sessionTitle}!`,
        message: `Último recordatorio automático: mañana (${eventDate}) entregamos los regalos de "${sessionTitle}". No olvides llevar tu obsequio envuelto y mantener el secreto hasta el final.`,
        scheduledFor: this.subtractDays(eventDate, 1),
        recipientScope: 'all_participants',
      },
    ];
  }
}
