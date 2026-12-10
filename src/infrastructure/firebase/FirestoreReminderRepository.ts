import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore/lite';
import {
  DeliveryMode,
  ReminderScope,
  ReminderStatus,
  ReminderType,
} from '../../domain/constants/ValidationConstraints.ts';
import { EmailReminder } from '../../domain/entities/EmailReminder.ts';
import {
  CreateReminderRecordInput,
  IReminderRepository,
  UpdateReminderStatusInput,
} from '../../domain/repositories/IReminderRepository.ts';
import { db } from './firebaseClient.ts';
import { handleFirestoreError, OperationType } from './firestoreErrorHandler.ts';

function toDate(value: unknown): Date {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return new Date();
}

function mapReminder(data: Record<string, unknown>): EmailReminder {
  return new EmailReminder({
    id: String(data.id ?? ''),
    sessionId: String(data.sessionId ?? ''),
    adminUid: String(data.adminUid ?? ''),
    type: (data.type as ReminderType) ?? 'event_countdown',
    subject: String(data.subject ?? ''),
    message: String(data.message ?? ''),
    scheduledFor: String(data.scheduledFor ?? ''),
    recipientScope: (data.recipientScope as ReminderScope) ?? 'all_participants',
    status: (data.status as ReminderStatus) ?? 'scheduled',
    deliveryMode: (data.deliveryMode as DeliveryMode) ?? 'pending',
    recipientCount: Number(data.recipientCount ?? 0),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  });
}

export class FirestoreReminderRepository implements IReminderRepository {
  public async listBySession(sessionId: string, adminUid: string): Promise<EmailReminder[]> {
    const path = `sessions/${sessionId}/reminders`;
    try {
      const q = query(
        collection(db, 'sessions', sessionId, 'reminders'),
        where('adminUid', '==', adminUid),
        limit(50),
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => mapReminder(d.data() as Record<string, unknown>))
        .sort((a, b) => a.props.scheduledFor.localeCompare(b.props.scheduledFor));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  public async createBatch(reminders: readonly CreateReminderRecordInput[]): Promise<void> {
    if (reminders.length === 0) return;
    const path = `sessions/${reminders[0].sessionId}/reminders`;
    try {
      const batch = writeBatch(db);
      const now = serverTimestamp();

      for (const rem of reminders) {
        const ref = doc(db, 'sessions', rem.sessionId, 'reminders', rem.reminderId);
        batch.set(ref, {
          id: rem.reminderId,
          sessionId: rem.sessionId,
          adminUid: rem.adminUid,
          type: rem.type,
          subject: rem.subject,
          message: rem.message,
          scheduledFor: rem.scheduledFor,
          recipientScope: rem.recipientScope,
          status: 'scheduled',
          deliveryMode: 'pending',
          recipientCount: rem.recipientCount,
          createdAt: now,
          updatedAt: now,
        });
      }

      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  public async createOne(rem: CreateReminderRecordInput): Promise<void> {
    const path = `sessions/${rem.sessionId}/reminders/${rem.reminderId}`;
    try {
      const now = serverTimestamp();
      await setDoc(doc(db, 'sessions', rem.sessionId, 'reminders', rem.reminderId), {
        id: rem.reminderId,
        sessionId: rem.sessionId,
        adminUid: rem.adminUid,
        type: rem.type,
        subject: rem.subject,
        message: rem.message,
        scheduledFor: rem.scheduledFor,
        recipientScope: rem.recipientScope,
        status: 'scheduled',
        deliveryMode: 'pending',
        recipientCount: rem.recipientCount,
        createdAt: now,
        updatedAt: now,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  public async updateStatus(input: UpdateReminderStatusInput): Promise<void> {
    const path = `sessions/${input.sessionId}/reminders/${input.reminderId}`;
    try {
      await updateDoc(doc(db, 'sessions', input.sessionId, 'reminders', input.reminderId), {
        status: input.status,
        deliveryMode: input.deliveryMode,
        recipientCount: input.recipientCount,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  public async deleteReminder(sessionId: string, reminderId: string): Promise<void> {
    const path = `sessions/${sessionId}/reminders/${reminderId}`;
    try {
      await deleteDoc(doc(db, 'sessions', sessionId, 'reminders', reminderId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}
