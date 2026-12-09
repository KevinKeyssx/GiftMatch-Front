import { VALIDATION_PATTERNS } from '../constants/ValidationConstraints.ts';
import { SafeUrl } from '../value-objects/SafeUrl.ts';

export interface GiftIdea {
	readonly id             : string;
	readonly title          : string;
	readonly description    : string;
	readonly purchaseUrl    : string;
	readonly estimatedPrice : number;
	readonly sizeOrNotes    : string;
	readonly imageUrls      : readonly string[];
}

export interface GiftWishlistProps {
	readonly participantId   : string;
	readonly sessionId       : string;
	readonly adminUid        : string;
	readonly displayName     : string;
	readonly bio             : string;
	readonly avoidItems      : readonly string[];
	readonly giftTitle       : string;
	readonly giftDescription : string;
	readonly purchaseUrl     : string;
	readonly estimatedPrice  : number;
	readonly sizeOrNotes     : string;
	readonly ideas           : readonly GiftIdea[];
	readonly createdAt       : Date;
	readonly updatedAt       : Date;
}

/**
 * Domain entity representing a participant's profile bio, desired gift ideas,
 * avoided items, direct purchase links, and reference images.
 */
export class GiftWishlist {
	public readonly props: GiftWishlistProps;

	public constructor( props: GiftWishlistProps ) {
		this.props = props;
	}

	public get bio(): string {
		return this.props.bio;
	}

	public get avoidItems(): readonly string[] {
		return this.props.avoidItems;
	}

	public get ideas(): readonly GiftIdea[] {
		return this.props.ideas;
	}

	public get ideaCount(): number {
		return this.props.ideas.length;
	}

	public get primaryIdea(): GiftIdea | null {
		return this.props.ideas[ 0 ] ?? null;
	}

	public get hasGiftIdeas(): boolean {
		return this.props.ideas.length > 0 || this.props.giftTitle.trim().length > 0;
	}

	public get isConfigured(): boolean {
		return (
			this.hasGiftIdeas ||
			this.props.bio.trim().length > 0 ||
			this.props.avoidItems.length > 0
		);
	}

	public get hasSafePurchaseUrl(): boolean {
		const firstUrl = this.primaryIdea?.purchaseUrl ?? this.props.purchaseUrl;
		return SafeUrl.isSafeForRender( firstUrl );
	}

	public static isIdeaUrlSafe( idea: GiftIdea ): boolean {
		return SafeUrl.isSafeForRender( idea.purchaseUrl );
	}

	public static isSafeGiftImageUrl( url: string ): boolean {
		return VALIDATION_PATTERNS.GIFT_IMAGE_URL.test( url.trim() );
	}

	public static ideaExceedsBudget( idea: GiftIdea, maxBudget: number ): boolean {
		return idea.estimatedPrice > 0 && idea.estimatedPrice > maxBudget;
	}

	public exceedsBudget( maxBudget: number ): boolean {
		return this.props.estimatedPrice > 0 && this.props.estimatedPrice > maxBudget;
	}
}
