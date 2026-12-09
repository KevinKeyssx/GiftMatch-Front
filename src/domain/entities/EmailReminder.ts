import {
  DeliveryMode,
  ReminderScope,
  ReminderStatus,
  ReminderType,
} from '../constants/ValidationConstraints.ts';

export interface EmailReminderProps {
  readonly id: string;
  readonly sessionId: string;
  readonly adminUid: string;
  readonly type: ReminderType;
  readonly subject: string;
  readonly message: string;
  readonly scheduledFor: string; // YYYY-MM-DD
  readonly recipientScope: ReminderScope;
  readonly status: ReminderStatus;
  readonly deliveryMode: DeliveryMode;
  readonly recipientCount: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * Domain entity representing an automatic or custom email reminder for an event.
 */
export class EmailReminder {
  public readonly props: EmailReminderProps;

  public constructor(props: EmailReminderProps) {
    this.props = props;
  }

  public get isDueTodayOrPast(): boolean {
    if (this.props.status !== 'scheduled') return false;
    const today = new Date().toISOString().slice(0, 10);
    return this.props.scheduledFor <= today;
  }
}
