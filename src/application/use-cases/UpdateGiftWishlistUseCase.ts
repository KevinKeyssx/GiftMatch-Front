import { VALIDATION_LIMITS } from '../../domain/constants/ValidationConstraints.ts';
import { type GiftIdea } from '../../domain/entities/GiftWishlist.ts';
import { type IWishlistRepository } from '../../domain/repositories/IWishlistRepository.ts';
import { type GiftIdeaInput, validateGiftIdeas } from './GiftIdeaValidator.ts';

export type { GiftIdeaInput };

export interface UpdateGiftWishlistCommand {
	readonly sessionId     : string;
	readonly participantId : string;
	readonly displayName   : string;
	readonly bio?          : string;
	readonly avoidItems?   : readonly string[];
	readonly ideas         : readonly GiftIdeaInput[];
}

export function normalizeAvoidItems( rawItems: readonly string[] | undefined ): string[] {
	if ( !Array.isArray( rawItems ) ) return [];

	const seen = new Set<string>();
	const normalized: string[] = [];

	for ( const raw of rawItems ) {
		const cleaned = raw.trim();
		if ( !cleaned ) continue;
		if ( cleaned.length > VALIDATION_LIMITS.AVOID_ITEM_MAX ) {
			throw new Error(
				`Cada elemento a evitar no puede superar ${VALIDATION_LIMITS.AVOID_ITEM_MAX} caracteres.`,
			);
		}
		const lowerKey = cleaned.toLowerCase();
		if ( seen.has( lowerKey ) ) continue;
		seen.add( lowerKey );
		normalized.push( cleaned );
	}

	if ( normalized.length > VALIDATION_LIMITS.AVOID_ITEMS_MAX ) {
		throw new Error(
			`Puedes listar hasta ${VALIDATION_LIMITS.AVOID_ITEMS_MAX} cosas que prefieres evitar.`,
		);
	}

	return normalized;
}

/**
 * Allows a participant to manage their visible profile bio, gift ideas,
 * and avoided items with verified safe purchase links and reference images.
 */
export class UpdateGiftWishlistUseCase {
	public constructor( private readonly wishlistRepo: IWishlistRepository ) {}

	public async execute( command: UpdateGiftWishlistCommand ): Promise<GiftIdea[]> {
		const cleanName = command.displayName.trim();
		if (
			cleanName.length < VALIDATION_LIMITS.NAME_MIN ||
			cleanName.length > VALIDATION_LIMITS.NAME_MAX
		) {
			throw new Error( 'Tu nombre visible debe tener entre 1 y 100 caracteres.' );
		}

		const cleanBio = ( command.bio ?? '' ).trim();
		if ( cleanBio.length > VALIDATION_LIMITS.BIO_MAX ) {
			throw new Error(
				`Tu descripción personal no puede superar ${VALIDATION_LIMITS.BIO_MAX} caracteres.`,
			);
		}

		const cleanAvoidItems = normalizeAvoidItems( command.avoidItems );
		const validatedIdeas = validateGiftIdeas( command.ideas );
		const primary = validatedIdeas[ 0 ];

		await this.wishlistRepo.updateWishlist({
			sessionId       : command.sessionId,
			participantId   : command.participantId,
			displayName     : cleanName,
			bio             : cleanBio,
			avoidItems      : cleanAvoidItems,
			giftTitle       : primary?.title ?? '',
			giftDescription : primary?.description ?? '',
			purchaseUrl     : primary?.purchaseUrl ?? '',
			estimatedPrice  : primary?.estimatedPrice ?? 0,
			sizeOrNotes     : primary?.sizeOrNotes ?? '',
			ideas           : validatedIdeas,
		});

		return validatedIdeas;
	}
}
