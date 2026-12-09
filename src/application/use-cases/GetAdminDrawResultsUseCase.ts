import { SecretAssignment } from '../../domain/entities/SecretAssignment.ts';
import { IAssignmentRepository } from '../../domain/repositories/IAssignmentRepository.ts';

/**
 * Use case allowing the session administrator / creator to consult
 * all Secret Santa pairings after the draw has been completed.
 */
export class GetAdminDrawResultsUseCase {
  public constructor(private readonly assignmentRepo: IAssignmentRepository) {}

  public async execute(sessionId: string, adminUid: string): Promise<SecretAssignment[]> {
    return this.assignmentRepo.listSessionAssignmentsForAdmin(sessionId, adminUid);
  }
}
