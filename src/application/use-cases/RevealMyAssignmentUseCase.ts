import { GiftWishlist } from '../../domain/entities/GiftWishlist.ts';
import { SecretAssignment } from '../../domain/entities/SecretAssignment.ts';
import { IAssignmentRepository } from '../../domain/repositories/IAssignmentRepository.ts';
import { IWishlistRepository } from '../../domain/repositories/IWishlistRepository.ts';

export interface RevealedSecretMatch {
  readonly assignment: SecretAssignment;
  readonly recipientWishlist: GiftWishlist | null;
}

/**
 * Retrieves the currently authenticated participant's confidential Secret Santa assignment
 * along with the assigned recipient's live gift wishlist.
 */
export class RevealMyAssignmentUseCase {
  public constructor(
    private readonly assignmentRepo: IAssignmentRepository,
    private readonly wishlistRepo: IWishlistRepository,
  ) {}

  public async load(
    sessionId: string,
    giverParticipantId: string,
    markRevealed: boolean,
  ): Promise<RevealedSecretMatch | null> {
    const assignment = await this.assignmentRepo.getMyAssignment(sessionId, giverParticipantId);
    if (!assignment) {
      return null;
    }

    if (markRevealed && !assignment.props.hasRevealed) {
      await this.assignmentRepo.markAssignmentRevealed(sessionId, giverParticipantId);
    }

    const recipientWishlist = await this.wishlistRepo.getWishlist(
      sessionId,
      assignment.receiverParticipantId,
    );

    return {
      assignment,
      recipientWishlist,
    };
  }
}
