import { type DeliveryMode } from '../../domain/constants/ValidationConstraints.ts';

export interface EmailRecipient {
	readonly name  : string;
	readonly email : string;
}

export interface DispatchReminderEmailPayload {
	readonly sessionTitle    : string;
	readonly eventDate       : string;
	readonly eventTime?      : string;
	readonly eventLocation?  : string;
	readonly formattedBudget : string;
	readonly subject         : string;
	readonly message         : string;
	readonly recipients      : readonly EmailRecipient[];
}

export interface DispatchReminderEmailResult {
	readonly deliveredCount : number;
	readonly deliveryMode   : DeliveryMode;
	readonly infoMessage    : string;
}

export interface DrawNotificationPayloadItem {
	readonly giverName           : string;
	readonly giverEmail          : string;
	readonly receiverName        : string;
	readonly recipientBio?       : string;
	readonly giftIdeasSummary    : string;
	readonly recipientAvoidItems?: readonly string[];
}

export interface DispatchDrawEmailsPayload {
	readonly sessionTitle    : string;
	readonly eventDate       : string;
	readonly eventTime?      : string;
	readonly eventLocation?  : string;
	readonly formattedBudget : string;
	readonly roomUrl         : string;
	readonly notifications   : readonly DrawNotificationPayloadItem[];
}

export interface DispatchDrawEmailsResult {
	readonly deliveredCount : number;
	readonly deliveryMode   : DeliveryMode;
	readonly infoMessage    : string;
}

export interface IEmailNotifier {
	dispatchReminder(
		payload: DispatchReminderEmailPayload,
		authToken: string,
	): Promise<DispatchReminderEmailResult>;
	dispatchDrawResults(
		payload: DispatchDrawEmailsPayload,
		authToken: string,
	): Promise<DispatchDrawEmailsResult>;
}
