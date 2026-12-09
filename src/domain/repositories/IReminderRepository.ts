import { EmailReminder } from '../entities/EmailReminder.ts';
import {
  DeliveryMode,
  ReminderScope,
  ReminderStatus,
  ReminderType,
} from '../constants/ValidationConstraints.ts';

export interface CreateReminderRecordInput {
  readonly reminderId: string;
  readonly sessionId: string;
  readonly adminUid: string;
  readonly type: ReminderType;
  readonly subject: string;
  readonly message: string;
  readonly scheduledFor: string;
  readonly recipientScope: ReminderScope;
  readonly recipientCount: number;
}

export interface UpdateReminderStatusInput {
  readonly sessionId: string;
  readonly reminderId: string;
  readonly status: ReminderStatus;
  readonly deliveryMode: DeliveryMode;
  readonly recipientCount: number;
}

export interface IReminderRepository {
  listBySession(sessionId: string, adminUid: string): Promise<EmailReminder[]>;
  createBatch(reminders: readonly CreateReminderRecordInput[]): Promise<void>;
  createOne(reminder: CreateReminderRecordInput): Promise<void>;
  updateStatus(input: UpdateReminderStatusInput): Promise<void>;
  deleteReminder(sessionId: string, reminderId: string): Promise<void>;
}
