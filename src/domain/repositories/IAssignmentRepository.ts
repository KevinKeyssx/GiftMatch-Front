import { SecretAssignment } from '../entities/SecretAssignment.ts';
import { DrawPairing } from '../services/SecretSantaDrawService.ts';
import { ParticipantMembership } from '../entities/ParticipantMembership.ts';

export interface CommitDrawInput {
  readonly sessionId: string;
  readonly adminUid: string;
  readonly pairings: readonly DrawPairing[];
  readonly memberships: readonly ParticipantMembership[];
}

export interface IAssignmentRepository {
  commitPrivateDraw(input: CommitDrawInput): Promise<void>;
  getMyAssignment(sessionId: string, giverParticipantId: string): Promise<SecretAssignment | null>;
  listSessionAssignmentsForAdmin(sessionId: string, adminUid: string): Promise<SecretAssignment[]>;
  markAssignmentRevealed(sessionId: string, giverParticipantId: string): Promise<void>;
}
