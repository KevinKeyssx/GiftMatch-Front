import { type NotificationStatus } from '../../domain/constants/ValidationConstraints.ts';
import { type GiftWishlist } from '../../domain/entities/GiftWishlist.ts';
import { type SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
import { type ISessionRepository } from '../../domain/repositories/ISessionRepository.ts';
import { Budget } from '../../domain/value-objects/Budget.ts';
import { type IAuthService } from '../ports/IAuthService.ts';
import {
	type DispatchDrawEmailsResult,
	type DrawNotificationPayloadItem,
	type IEmailNotifier,
} from '../ports/IEmailNotifier.ts';

export interface DrawEmailPairInput {
	readonly membershipId      : string;
	readonly giverName         : string;
	readonly giverEmail        : string;
	readonly receiverName      : string;
	readonly receiverWishlist? : GiftWishlist;
}

export function summarizeGiftIdeas( wishlist: GiftWishlist | undefined ): string {
	if ( !wishlist || !wishlist.hasGiftIdeas ) {
		return 'Aún no ha agregado ideas de regalo. Puedes revisar actualizaciones en la sala.';
	}
	return wishlist.ideas
		.slice( 0, 3 )
		.map( ( idea, index ) => {
			const pricePart = idea.estimatedPrice > 0 ? ` (~${idea.estimatedPrice})` : '';
			const urlPart = idea.purchaseUrl ? ` — ${idea.purchaseUrl}` : '';
			return `${index + 1}. ${idea.title}${pricePart}${urlPart}`;
		})
		.join( '\n' );
}

export async function dispatchAndRecordDrawNotifications( params: {
	readonly session       : SecretSantaSession;
	readonly pairs         : readonly DrawEmailPairInput[];
	readonly roomUrl       : string;
	readonly emailNotifier : IEmailNotifier;
	readonly authService   : IAuthService;
	readonly sessionRepo   : ISessionRepository;
}): Promise<DispatchDrawEmailsResult> {
	const emailablePairs = params.pairs.filter( ( pair ) => pair.giverEmail.trim().length > 0 );
	const withoutEmailPairs = params.pairs.filter( ( pair ) => pair.giverEmail.trim().length === 0 );

	if ( emailablePairs.length === 0 ) {
		await params.sessionRepo.updateNotificationStatuses(
			withoutEmailPairs.map( ( pair ) => ({
				membershipId : pair.membershipId,
				status       : 'pending',
			}) ),
		);
		return {
			deliveredCount : 0,
			deliveryMode   : 'preview_only',
			infoMessage    : 'Ningún participante tiene correo registrado; todos quedan pendientes para abrir su sobre en la sala.',
		};
	}

	const formattedBudget = Budget.create(
		params.session.props.maxBudget,
		params.session.props.currency,
	).format();

	const notifications: DrawNotificationPayloadItem[] = emailablePairs.map( ( pair ) => ({
		giverName           : pair.giverName,
		giverEmail          : pair.giverEmail,
		receiverName        : pair.receiverName,
		recipientBio        : pair.receiverWishlist?.bio ?? '',
		giftIdeasSummary    : summarizeGiftIdeas( pair.receiverWishlist ),
		recipientAvoidItems : pair.receiverWishlist?.avoidItems ?? [],
	}) );

	let emailResult: DispatchDrawEmailsResult;
	try {
		const token = await params.authService.getIdToken();
		if ( !token ) {
			emailResult = {
				deliveredCount : 0,
				deliveryMode   : 'preview_only',
				infoMessage    : 'No se encontró token de sesión para enviar correos.',
			};
		} else {
			emailResult = await params.emailNotifier.dispatchDrawResults(
				{
					sessionTitle    : params.session.title,
					eventDate       : params.session.props.eventDate,
					eventTime       : params.session.props.eventTime,
					eventLocation   : params.session.props.eventLocation,
					formattedBudget,
					roomUrl         : params.roomUrl,
					notifications,
				},
				token,
			);
		}
	} catch ( error ) {
		emailResult = {
			deliveredCount : 0,
			deliveryMode   : 'preview_only',
			infoMessage    :
				error instanceof Error
					? error.message
					: 'El proveedor de correo rechazó el envío automático.',
		};
	}

	const nextStatus: NotificationStatus =
		emailResult.deliveryMode === 'resend' || emailResult.deliveryMode === 'smtp'
			? 'sent'
			: 'preview_only';

	await params.sessionRepo.updateNotificationStatuses([
		...emailablePairs.map( ( pair ) => ({
			membershipId : pair.membershipId,
			status       : nextStatus,
		}) ),
		...withoutEmailPairs.map( ( pair ) => ({
			membershipId : pair.membershipId,
			status       : 'pending' as NotificationStatus,
		}) ),
	]);

	if ( withoutEmailPairs.length > 0 ) {
		return {
			deliveredCount : emailResult.deliveredCount,
			deliveryMode   : emailResult.deliveryMode,
			infoMessage    : `${emailResult.infoMessage} (${withoutEmailPairs.length} participante(s) sin correo quedan en estado pendiente).`,
		};
	}

	return emailResult;
}
