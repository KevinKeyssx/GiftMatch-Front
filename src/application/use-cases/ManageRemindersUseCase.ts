import {
  ReminderScope,
  ReminderType,
  VALIDATION_LIMITS,
  VALIDATION_PATTERNS,
} from '../../domain/constants/ValidationConstraints.ts';
import { EmailReminder } from '../../domain/entities/EmailReminder.ts';
import { GiftWishlist } from '../../domain/entities/GiftWishlist.ts';
import { ParticipantMembership } from '../../domain/entities/ParticipantMembership.ts';
import { SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
import { IReminderRepository } from '../../domain/repositories/IReminderRepository.ts';
import { Budget } from '../../domain/value-objects/Budget.ts';
import {
  DispatchReminderEmailResult,
  IEmailNotifier,
} from '../ports/IEmailNotifier.ts';
import { IAuthService } from '../ports/IAuthService.ts';
import { generateSafeId } from './IdGenerator.ts';

export interface CreateCustomReminderCommand {
  readonly sessionId: string;
  readonly adminUid: string;
  readonly type: ReminderType;
  readonly subject: string;
  readonly message: string;
  readonly scheduledFor: string;
  readonly recipientScope: ReminderScope;
  readonly recipientCount: number;
}

export interface DispatchReminderCommand {
  readonly session: SecretSantaSession;
  readonly reminder: EmailReminder;
  readonly participants: readonly ParticipantMembership[];
  readonly wishlists: readonly GiftWishlist[];
}

export class ManageRemindersUseCase {
  public constructor(
    private readonly reminderRepo: IReminderRepository,
    private readonly emailNotifier: IEmailNotifier,
    private readonly authService: IAuthService,
  ) {}

  public async createReminder(command: CreateCustomReminderCommand): Promise<void> {
    const cleanSubject = command.subject.trim();
    if (
      cleanSubject.length < VALIDATION_LIMITS.REMINDER_SUBJECT_MIN ||
      cleanSubject.length > VALIDATION_LIMITS.REMINDER_SUBJECT_MAX
    ) {
      throw new Error('El asunto del recordatorio debe tener entre 2 y 160 caracteres.');
    }

    const cleanMessage = command.message.trim();
    if (
      cleanMessage.length < VALIDATION_LIMITS.REMINDER_MESSAGE_MIN ||
      cleanMessage.length > VALIDATION_LIMITS.REMINDER_MESSAGE_MAX
    ) {
      throw new Error('El mensaje del recordatorio debe tener entre 5 y 1200 caracteres.');
    }

    if (!VALIDATION_PATTERNS.ISO_DATE.test(command.scheduledFor)) {
      throw new Error('Selecciona una fecha válida para programar el recordatorio.');
    }

    await this.reminderRepo.createOne({
      reminderId: generateSafeId('rem', 12),
      sessionId: command.sessionId,
      adminUid: command.adminUid,
      type: command.type,
      subject: cleanSubject,
      message: cleanMessage,
      scheduledFor: command.scheduledFor,
      recipientScope: command.recipientScope,
      recipientCount: Math.max(0, Math.min(VALIDATION_LIMITS.MAX_PARTICIPANTS, command.recipientCount)),
    });
  }

  public async dispatchNow(command: DispatchReminderCommand): Promise<DispatchReminderEmailResult> {
    const token = await this.authService.getIdToken();
    if (!token) {
      throw new Error('Inicia sesión nuevamente para enviar recordatorios por correo.');
    }

    const wishlistMap = new Map(command.wishlists.map((w) => [w.props.participantId, w]));
    const targetParticipants =
      command.reminder.props.recipientScope === 'missing_wishlist'
        ? command.participants.filter((p) => {
            const wl = wishlistMap.get(p.participantId);
            return !wl || !wl.isConfigured;
          })
        : command.participants;

    const emailableTargets = targetParticipants.filter((p) => p.hasEmail);

    if (targetParticipants.length === 0) {
      throw new Error(
        command.reminder.props.recipientScope === 'missing_wishlist'
          ? 'Todos los participantes ya completaron su regalo sugerido.'
          : 'Agrega al menos un participante antes de enviar el recordatorio.',
      );
    }

    if (emailableTargets.length === 0) {
      throw new Error(
        'Ninguno de los participantes seleccionados tiene correo electrónico registrado para recibir recordatorios.',
      );
    }

    const formattedBudget = Budget.create(
      command.session.props.maxBudget,
      command.session.props.currency,
    ).format();

    try {
      const result = await this.emailNotifier.dispatchReminder(
        {
          sessionTitle: command.session.title,
          eventDate: command.session.props.eventDate,
          eventTime: command.session.props.eventTime,
          eventLocation: command.session.props.eventLocation,
          formattedBudget,
          subject: command.reminder.props.subject,
          message: command.reminder.props.message,
          recipients: emailableTargets.map((p) => ({
            name: p.props.memberName,
            email: p.props.memberEmail,
          })),
        },
        token,
      );

      await this.reminderRepo.updateStatus({
        sessionId: command.session.id,
        reminderId: command.reminder.props.id,
        status: 'sent',
        deliveryMode: result.deliveryMode,
        recipientCount: emailableTargets.length,
      });

      return result;
    } catch (error) {
      await this.reminderRepo.updateStatus({
        sessionId: command.session.id,
        reminderId: command.reminder.props.id,
        status: 'failed',
        deliveryMode: 'pending',
        recipientCount: emailableTargets.length,
      });
      throw error;
    }
  }

  public async deleteReminder(sessionId: string, reminderId: string): Promise<void> {
    await this.reminderRepo.deleteReminder(sessionId, reminderId);
  }
}
