import {
	collection,
	doc,
	getDoc,
	getDocs,
	limit,
	query,
	serverTimestamp,
	Timestamp,
	updateDoc,
	where,
	writeBatch,
} from 'firebase/firestore/lite';
import {
	type IWishlistRepository,
	type ModerateWishlistContentInput,
	type UpdateWishlistRecordInput,
} from '../../domain/repositories/IWishlistRepository.ts';
import { type GiftIdea, GiftWishlist } from '../../domain/entities/GiftWishlist.ts';
import { db } from './firebaseClient.ts';
import { handleFirestoreError, OperationType } from './firestoreErrorHandler.ts';

function toDate( value: unknown ): Date {
	if ( value instanceof Timestamp ) return value.toDate();
	if ( value instanceof Date ) return value;
	return new Date();
}

function mapImageUrls( raw: unknown ): string[] {
	if ( !Array.isArray( raw ) ) return [];
	return raw
		.filter( ( entry ): entry is string => typeof entry === 'string' )
		.map( ( url ) => url.trim() )
		.filter( ( url ) => GiftWishlist.isSafeGiftImageUrl( url ) )
		.slice( 0, 3 );
}

function mapAvoidItems( raw: unknown ): string[] {
	if ( !Array.isArray( raw ) ) return [];
	return raw
		.filter( ( entry ): entry is string => typeof entry === 'string' )
		.map( ( item ) => item.trim() )
		.filter( ( item ) => item.length > 0 )
		.slice( 0, 15 );
}

function mapIdeas(
	rawIdeas: unknown,
	legacy: {
		giftTitle       : string;
		giftDescription : string;
		purchaseUrl     : string;
		estimatedPrice  : number;
		sizeOrNotes     : string;
	},
): GiftIdea[] {
	if ( Array.isArray( rawIdeas ) ) {
		return rawIdeas
			.filter( ( item ): item is Record<string, unknown> => Boolean( item && typeof item === 'object' ) )
			.map( ( item, idx ) => ({
				id             : String( item.id ?? `idea_item${idx + 1}` ),
				title          : String( item.title ?? '' ),
				description    : String( item.description ?? '' ),
				purchaseUrl    : String( item.purchaseUrl ?? '' ),
				estimatedPrice : Number( item.estimatedPrice ?? 0 ),
				sizeOrNotes    : String( item.sizeOrNotes ?? '' ),
				imageUrls      : mapImageUrls( item.imageUrls ),
			}) )
			.filter( ( idea ) => idea.title.trim().length > 0 );
	}

	if ( legacy.giftTitle.trim().length > 0 ) {
		return [
			{
				id             : 'idea_legacy1',
				title          : legacy.giftTitle,
				description    : legacy.giftDescription,
				purchaseUrl    : legacy.purchaseUrl,
				estimatedPrice : legacy.estimatedPrice,
				sizeOrNotes    : legacy.sizeOrNotes,
				imageUrls      : [],
			},
		];
	}

	return [];
}

function mapWishlist( data: Record<string, unknown> ): GiftWishlist {
	const giftTitle = String( data.giftTitle ?? '' );
	const giftDescription = String( data.giftDescription ?? '' );
	const purchaseUrl = String( data.purchaseUrl ?? '' );
	const estimatedPrice = Number( data.estimatedPrice ?? 0 );
	const sizeOrNotes = String( data.sizeOrNotes ?? '' );

	const ideas = mapIdeas( data.ideas, {
		giftTitle,
		giftDescription,
		purchaseUrl,
		estimatedPrice,
		sizeOrNotes,
	});

	return new GiftWishlist({
		participantId   : String( data.participantId ?? '' ),
		sessionId       : String( data.sessionId ?? '' ),
		adminUid        : String( data.adminUid ?? '' ),
		displayName     : String( data.displayName ?? '' ),
		bio             : String( data.bio ?? '' ),
		avoidItems      : mapAvoidItems( data.avoidItems ),
		giftTitle,
		giftDescription,
		purchaseUrl,
		estimatedPrice,
		sizeOrNotes,
		ideas,
		createdAt       : toDate( data.createdAt ),
		updatedAt       : toDate( data.updatedAt ),
	});
}

export class FirestoreWishlistRepository implements IWishlistRepository {
	public async getWishlist( sessionId: string, participantId: string ): Promise<GiftWishlist | null> {
		const path = `sessions/${sessionId}/wishlists/${participantId}`;
		try {
			const snap = await getDoc( doc( db, 'sessions', sessionId, 'wishlists', participantId ) );
			if ( !snap.exists() ) return null;
			return mapWishlist( snap.data() as Record<string, unknown> );
		} catch ( error ) {
			handleFirestoreError( error, OperationType.GET, path );
		}
	}

	public async listSessionWishlistsForAdmin(
		sessionId: string,
		adminUid: string,
	): Promise<GiftWishlist[]> {
		const path = `sessions/${sessionId}/wishlists`;
		try {
			const q = query(
				collection( db, 'sessions', sessionId, 'wishlists' ),
				where( 'adminUid', '==', adminUid ),
				limit( 50 ),
			);
			const snap = await getDocs( q );
			return snap.docs.map( ( d ) => mapWishlist( d.data() as Record<string, unknown> ) );
		} catch ( error ) {
			handleFirestoreError( error, OperationType.LIST, path );
		}
	}

	public async updateWishlist( input: UpdateWishlistRecordInput ): Promise<void> {
		const path = `sessions/${input.sessionId}/wishlists/${input.participantId}`;
		try {
			const wishlistRef = doc( db, 'sessions', input.sessionId, 'wishlists', input.participantId );
			const roomProfileRef = doc( db, 'sessions', input.sessionId, 'roomProfiles', input.participantId );
			const membershipRef = doc( db, 'sessionMemberships', `${input.sessionId}_${input.participantId}` );

			const roomProfileSnap = await getDoc( roomProfileRef );
			const batch = writeBatch( db );
			const now = serverTimestamp();

			batch.update( wishlistRef, {
				displayName     : input.displayName,
				bio             : input.bio,
				avoidItems      : [ ...input.avoidItems ],
				giftTitle       : input.giftTitle,
				giftDescription : input.giftDescription,
				purchaseUrl     : input.purchaseUrl,
				estimatedPrice  : input.estimatedPrice,
				sizeOrNotes     : input.sizeOrNotes,
				ideas           : input.ideas.map( ( idea ) => ({
					id             : idea.id,
					title          : idea.title,
					description    : idea.description,
					purchaseUrl    : idea.purchaseUrl,
					estimatedPrice : idea.estimatedPrice,
					sizeOrNotes    : idea.sizeOrNotes,
					imageUrls      : [ ...idea.imageUrls ],
				}) ),
				updatedAt       : now,
			});

			batch.update( membershipRef, {
				memberName : input.displayName,
				updatedAt  : now,
			});

			if ( roomProfileSnap.exists() ) {
				batch.update( roomProfileRef, {
					displayName : input.displayName,
					updatedAt   : now,
				});
			}

			await batch.commit();
		} catch ( error ) {
			handleFirestoreError( error, OperationType.UPDATE, path );
		}
	}

	public async moderateWishlistContent( input: ModerateWishlistContentInput ): Promise<void> {
		const path = `sessions/${input.sessionId}/wishlists/${input.participantId}`;
		try {
			const wishlistRef = doc( db, 'sessions', input.sessionId, 'wishlists', input.participantId );
			await updateDoc( wishlistRef, {
				bio             : input.bio,
				avoidItems      : [ ...input.avoidItems ],
				giftTitle       : input.giftTitle,
				giftDescription : input.giftDescription,
				purchaseUrl     : input.purchaseUrl,
				estimatedPrice  : input.estimatedPrice,
				sizeOrNotes     : input.sizeOrNotes,
				ideas           : input.ideas.map( ( idea ) => ({
					id             : idea.id,
					title          : idea.title,
					description    : idea.description,
					purchaseUrl    : idea.purchaseUrl,
					estimatedPrice : idea.estimatedPrice,
					sizeOrNotes    : idea.sizeOrNotes,
					imageUrls      : [ ...idea.imageUrls ],
				}) ),
				updatedAt       : serverTimestamp(),
			});
		} catch ( error ) {
			handleFirestoreError( error, OperationType.UPDATE, path );
		}
	}
}
