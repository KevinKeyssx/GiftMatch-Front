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
import { SecretAssignment } from '../../domain/entities/SecretAssignment.ts';
import {
  CommitDrawInput,
  IAssignmentRepository,
} from '../../domain/repositories/IAssignmentRepository.ts';
import { db } from './firebaseClient.ts';
import { handleFirestoreError, OperationType } from './firestoreErrorHandler.ts';

function toDate(value: unknown): Date {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return new Date();
}

function mapAssignment(data: Record<string, unknown>): SecretAssignment {
  return new SecretAssignment({
    id: String(data.id ?? ''),
    sessionId: String(data.sessionId ?? ''),
    adminUid: String(data.adminUid ?? ''),
    giverParticipantId: String(data.giverParticipantId ?? ''),
    giverEmail: String(data.giverEmail ?? ''),
    giverName: String(data.giverName ?? ''),
    receiverParticipantId: String(data.receiverParticipantId ?? ''),
    receiverName: String(data.receiverName ?? ''),
    hasRevealed: Boolean(data.hasRevealed),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  });
}

export class FirestoreAssignmentRepository implements IAssignmentRepository {
  public async commitPrivateDraw(input: CommitDrawInput): Promise<void> {
    const path = `sessions/${input.sessionId}/assignments`;
    try {
      const batch = writeBatch(db);
      const now = serverTimestamp();

      for (const { giver, receiver } of input.pairings) {
        const assignmentRef = doc(
          db,
          'sessions',
          input.sessionId,
          'assignments',
          giver.participantId,
        );
        batch.set(assignmentRef, {
          id: giver.participantId,
          sessionId: input.sessionId,
          adminUid: input.adminUid,
          giverParticipantId: giver.participantId,
          giverEmail: giver.props.memberEmail,
          giverName: giver.props.memberName,
          receiverParticipantId: receiver.participantId,
          receiverName: receiver.props.memberName,
          hasRevealed: false,
          createdAt: now,
          updatedAt: now,
        });

        const lockRef = doc(
          db,
          'sessions',
          input.sessionId,
          'recipientLocks',
          receiver.participantId,
        );
        batch.set( lockRef, {
          receiverParticipantId : receiver.participantId,
          sessionId             : input.sessionId,
          adminUid              : input.adminUid,
          giverParticipantId    : giver.participantId,
          giverEmail            : giver.props.memberEmail,
          createdAt             : now,
        });
      }

      batch.update(doc(db, 'sessions', input.sessionId), {
        status: 'drawn',
        updatedAt: now,
      });

      for (const m of input.memberships) {
        batch.update(doc(db, 'sessionMemberships', m.id), {
          sessionStatus: 'drawn',
          updatedAt: now,
        });
      }

      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  public async getMyAssignment(
    sessionId: string,
    giverParticipantId: string,
  ): Promise<SecretAssignment | null> {
    const path = `sessions/${sessionId}/assignments/${giverParticipantId}`;
    try {
      const snap = await getDoc(doc(db, 'sessions', sessionId, 'assignments', giverParticipantId));
      if (!snap.exists()) return null;
      return mapAssignment(snap.data() as Record<string, unknown>);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  public async listSessionAssignmentsForAdmin(
    sessionId: string,
    adminUid: string,
  ): Promise<SecretAssignment[]> {
    const path = `sessions/${sessionId}/assignments`;
    try {
      const q = query(
        collection(db, 'sessions', sessionId, 'assignments'),
        where('adminUid', '==', adminUid),
        limit(50),
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapAssignment(d.data() as Record<string, unknown>))
        .sort((a, b) => a.props.giverName.localeCompare(b.props.giverName, 'es'));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  public async markAssignmentRevealed(
    sessionId: string,
    giverParticipantId: string,
  ): Promise<void> {
    const path = `sessions/${sessionId}/assignments/${giverParticipantId}`;
    try {
      await updateDoc(doc(db, 'sessions', sessionId, 'assignments', giverParticipantId), {
        hasRevealed: true,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}
