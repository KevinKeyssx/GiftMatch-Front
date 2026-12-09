import { type GiftIdea, type GiftWishlist } from '../entities/GiftWishlist.ts';

export interface UpdateWishlistRecordInput {
    readonly sessionId       : string;
    readonly participantId   : string;
    readonly displayName     : string;
    readonly bio             : string;
    readonly avoidItems      : readonly string[];
    readonly giftTitle       : string;
    readonly giftDescription : string;
    readonly purchaseUrl     : string;
    readonly estimatedPrice  : number;
    readonly sizeOrNotes     : string;
    readonly ideas           : readonly GiftIdea[];
}

export interface ModerateWishlistContentInput {
    readonly sessionId       : string;
    readonly participantId   : string;
    readonly bio             : string;
    readonly avoidItems      : readonly string[];
    readonly giftTitle       : string;
    readonly giftDescription : string;
    readonly purchaseUrl     : string;
    readonly estimatedPrice  : number;
    readonly sizeOrNotes     : string;
    readonly ideas           : readonly GiftIdea[];
}

export interface IWishlistRepository {
    getWishlist( sessionId: string, participantId: string ): Promise<GiftWishlist | null>;
    listSessionWishlistsForAdmin( sessionId: string, adminUid: string ): Promise<GiftWishlist[]>;
    updateWishlist( input: UpdateWishlistRecordInput ): Promise<void>;
    moderateWishlistContent( input: ModerateWishlistContentInput ): Promise<void>;
}
