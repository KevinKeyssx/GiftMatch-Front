import { type GiftIdea, type GiftWishlist } from '../../domain/entities/GiftWishlist.ts';
import { type SecretSantaSession } from '../../domain/entities/SecretSantaSession.ts';
import { type IWishlistRepository } from '../../domain/repositories/IWishlistRepository.ts';

export type WishlistModerationAction =
    | {
        readonly type   : 'remove_idea';
        readonly ideaId : string;
      }
    | {
        readonly type  : 'remove_avoid_item';
        readonly index : number;
      }
    | {
        readonly type : 'clear_bio';
      };

export interface ModerateParticipantWishlistCommand {
    readonly session  : SecretSantaSession;
    readonly adminUid : string;
    readonly wishlist : GiftWishlist;
    readonly action   : WishlistModerationAction;
}

export interface ModerateParticipantWishlistResult {
    readonly bio        : string;
    readonly avoidItems : readonly string[];
    readonly ideas      : readonly GiftIdea[];
}

/**
 * Allows the session organizer to inspect and remove inappropriate gift ideas,
 * avoided items, or personal bio text from any participant wishlist in the room.
 */
export class ModerateParticipantWishlistUseCase {
    public constructor( private readonly wishlistRepo: IWishlistRepository ) {}

    public async execute(
        command: ModerateParticipantWishlistCommand,
    ): Promise<ModerateParticipantWishlistResult> {
        if ( command.session.props.adminUid !== command.adminUid ) {
            throw new Error( 'Solo el administrador de la sesión puede moderar las listas de deseos.' );
        }

        if ( command.wishlist.props.sessionId !== command.session.id ) {
            throw new Error( 'La lista seleccionada no pertenece a esta sesión.' );
        }

        let nextBio: string = command.wishlist.props.bio;
        let nextAvoidItems: string[] = [ ...command.wishlist.avoidItems ];
        let nextIdeas: GiftIdea[] = [ ...command.wishlist.ideas ];

        switch ( command.action.type ) {
            case 'remove_idea': {
                const targetId = command.action.ideaId;
                const filtered = nextIdeas.filter( ( idea ) => idea.id !== targetId );
                if ( filtered.length === nextIdeas.length ) {
                    throw new Error( 'La idea de regalo seleccionada ya no existe en la lista.' );
                }
                nextIdeas = filtered;
                break;
            }
            case 'remove_avoid_item': {
                const idx = command.action.index;
                if ( idx < 0 || idx >= nextAvoidItems.length ) {
                    throw new Error( 'El elemento a evitar seleccionado no es válido.' );
                }
                nextAvoidItems = nextAvoidItems.filter( ( _, i ) => i !== idx );
                break;
            }
            case 'clear_bio': {
                nextBio = '';
                break;
            }
        }

        const primary: GiftIdea | undefined = nextIdeas[ 0 ];

        await this.wishlistRepo.moderateWishlistContent({
            sessionId       : command.session.id,
            participantId   : command.wishlist.props.participantId,
            bio             : nextBio,
            avoidItems      : nextAvoidItems,
            giftTitle       : primary?.title ?? '',
            giftDescription : primary?.description ?? '',
            purchaseUrl     : primary?.purchaseUrl ?? '',
            estimatedPrice  : primary?.estimatedPrice ?? 0,
            sizeOrNotes     : primary?.sizeOrNotes ?? '',
            ideas           : nextIdeas,
        });

        return {
            bio        : nextBio,
            avoidItems : nextAvoidItems,
            ideas      : nextIdeas,
        };
    }
}
