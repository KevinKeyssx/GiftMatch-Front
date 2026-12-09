import {
	VALIDATION_LIMITS,
	VALIDATION_PATTERNS,
} from '../../domain/constants/ValidationConstraints.ts';
import { type GiftIdea, GiftWishlist } from '../../domain/entities/GiftWishlist.ts';
import { generateSafeId } from './IdGenerator.ts';
import { SafeUrl } from '../../domain/value-objects/SafeUrl.ts';

export interface GiftIdeaInput {
	readonly id?            : string;
	readonly title          : string;
	readonly description    : string;
	readonly purchaseUrl    : string;
	readonly estimatedPrice : number;
	readonly sizeOrNotes    : string;
	readonly imageUrls?     : readonly string[];
}

export function validateGiftIdeas( rawIdeas: readonly GiftIdeaInput[] ): GiftIdea[] {
	if ( rawIdeas.length > VALIDATION_LIMITS.MAX_GIFT_IDEAS ) {
		throw new Error(
			`Puedes agregar como máximo ${VALIDATION_LIMITS.MAX_GIFT_IDEAS} ideas de regalo por sesión.`,
		);
	}

	return rawIdeas.map( ( raw ) => {
		const cleanTitle = raw.title.trim();
		if ( cleanTitle.length < 1 || cleanTitle.length > VALIDATION_LIMITS.GIFT_TITLE_MAX ) {
			throw new Error(
				`El título de cada regalo debe tener entre 1 y ${VALIDATION_LIMITS.GIFT_TITLE_MAX} caracteres.`,
			);
		}

		const cleanDescription = raw.description.trim();
		if ( cleanDescription.length > VALIDATION_LIMITS.GIFT_DESCRIPTION_MAX ) {
			throw new Error(
				`La descripción del regalo no puede superar ${VALIDATION_LIMITS.GIFT_DESCRIPTION_MAX} caracteres.`,
			);
		}

		const cleanNotes = raw.sizeOrNotes.trim();
		if ( cleanNotes.length > VALIDATION_LIMITS.SIZE_OR_NOTES_MAX ) {
			throw new Error(
				`Las notas o tallas no pueden superar ${VALIDATION_LIMITS.SIZE_OR_NOTES_MAX} caracteres.`,
			);
		}

		const safeUrl = SafeUrl.createOptional( raw.purchaseUrl );

		const price = Number.isFinite( raw.estimatedPrice )
			? Math.max( 0, Math.round( raw.estimatedPrice * 100 ) / 100 )
			: 0;
		if ( price > VALIDATION_LIMITS.MAX_BUDGET_MAX ) {
			throw new Error( 'El precio estimado excede el límite permitido.' );
		}

		const rawImages = Array.isArray( raw.imageUrls ) ? raw.imageUrls : [];
		if ( rawImages.length > VALIDATION_LIMITS.MAX_GIFT_IMAGES_PER_IDEA ) {
			throw new Error(
				`Cada idea de regalo admite un máximo de ${VALIDATION_LIMITS.MAX_GIFT_IMAGES_PER_IDEA} imágenes.`,
			);
		}

		const cleanImages = rawImages
			.map( ( url ) => url.trim() )
			.filter( ( url ) => url.length > 0 );
		for ( const imgUrl of cleanImages ) {
			if ( !GiftWishlist.isSafeGiftImageUrl( imgUrl ) ) {
				throw new Error( 'Una de las imágenes adjuntas no tiene un formato de ruta válido.' );
			}
		}

		const rawId = raw.id?.trim() ?? '';
		const validId =
			rawId.length >= VALIDATION_LIMITS.ID_MIN &&
			rawId.length <= VALIDATION_LIMITS.ID_MAX &&
			VALIDATION_PATTERNS.ID.test( rawId )
				? rawId
				: generateSafeId( 'idea', 10 );

		return {
			id             : validId,
			title          : cleanTitle,
			description    : cleanDescription,
			purchaseUrl    : safeUrl.value,
			estimatedPrice : price,
			sizeOrNotes    : cleanNotes,
			imageUrls      : cleanImages,
		};
	});
}
