import { VALIDATION_LIMITS } from '../constants/ValidationConstraints.ts';
import { type ParticipantMembership } from '../entities/ParticipantMembership.ts';
import { type DrawExclusion } from '../entities/SecretSantaSession.ts';

export interface DrawPairing {
	readonly giver    : ParticipantMembership;
	readonly receiver : ParticipantMembership;
}

const MAX_BACKTRACK_STEPS = 120_000;

/**
 * Pure domain service implementing randomized constraint-aware Secret Santa pairing
 * backed by Web Crypto API. Enforces custom directed exclusions, forbids self-assignment,
 * and avoids 2-person closed cycles (A <-> B) when there are 3 or more participants.
 */
export class SecretSantaDrawService {
	private randomInt( maxExclusive: number ): number {
		if ( maxExclusive <= 1 ) return 0;
		const array = new Uint32Array( 1 );
		const maxUnbiased = Math.floor( 0xffffffff / maxExclusive ) * maxExclusive;
		let value = 0;
		do {
			crypto.getRandomValues( array );
			value = array[ 0 ];
		} while ( value >= maxUnbiased );
		return value % maxExclusive;
	}

	private shuffleInPlace<T>( items: T[] ): T[] {
		for ( let i = items.length - 1; i > 0; i -= 1 ) {
			const j = this.randomInt( i + 1 );
			const tmp = items[ i ];
			items[ i ] = items[ j ];
			items[ j ] = tmp;
		}
		return items;
	}

	public generatePrivatePairings(
		participants: readonly ParticipantMembership[],
		exclusions: readonly DrawExclusion[] = [],
	): DrawPairing[] {
		if ( participants.length < VALIDATION_LIMITS.MIN_PARTICIPANTS_FOR_DRAW ) {
			throw new Error(
				`Se necesitan al menos ${VALIDATION_LIMITS.MIN_PARTICIPANTS_FOR_DRAW} participantes para realizar el sorteo.`,
			);
		}

		const nonEmptyEmails = participants
			.map( ( p ) => p.props.memberEmail.trim().toLowerCase() )
			.filter( ( email ) => email.length > 0 );
		const uniqueEmails = new Set( nonEmptyEmails );
		if ( uniqueEmails.size !== nonEmptyEmails.length ) {
			throw new Error( 'Los participantes con correo deben tener un correo electrónico único.' );
		}

		const participantById = new Map( participants.map( ( p ) => [ p.participantId, p ] ) );
		const forbiddenMap = new Map<string, Set<string>>();
		for ( const p of participants ) {
			forbiddenMap.set( p.participantId, new Set( [ p.participantId ] ) );
		}

		for ( const rule of exclusions ) {
			if (
				participantById.has( rule.giverParticipantId ) &&
				participantById.has( rule.receiverParticipantId )
			) {
				forbiddenMap.get( rule.giverParticipantId )?.add( rule.receiverParticipantId );
			}
		}

		const allowedByGiver = new Map<string, string[]>();
		for ( const giver of participants ) {
			const blocked = forbiddenMap.get( giver.participantId )!;
			const candidates = participants
				.map( ( p ) => p.participantId )
				.filter( ( candidateId ) => !blocked.has( candidateId ) );

			if ( candidates.length === 0 ) {
				throw new Error(
					`Con las exclusiones actuales, ${giver.props.memberName} no tiene ninguna persona disponible a quién regalar. Ajusta las reglas de exclusión.`,
				);
			}

			allowedByGiver.set( giver.participantId, this.shuffleInPlace( candidates ) );
		}

		const n = participants.length;
		const assignedTo = new Map<string, string>();
		const usedReceivers = new Set<string>();
		let steps = 0;

		const solve = (): boolean => {
			if ( assignedTo.size === n ) {
				return true;
			}
			if ( steps >= MAX_BACKTRACK_STEPS ) {
				return false;
			}
			steps += 1;

			// Minimum Remaining Values (MRV): pick unassigned giver with fewest valid remaining receivers
			let bestGiverId: string | null = null;
			let bestCandidates: string[] = [];

			for ( const p of participants ) {
				const giverId = p.participantId;
				if ( assignedTo.has( giverId ) ) continue;

				const valid = ( allowedByGiver.get( giverId ) ?? [] ).filter( ( receiverId ) => {
					if ( usedReceivers.has( receiverId ) ) return false;
					// Avoid 2-person mutual loops (A <-> B) when N >= 3
					if ( n >= 3 && assignedTo.get( receiverId ) === giverId ) return false;
					return true;
				});

				if ( valid.length === 0 ) {
					return false;
				}

				if ( bestGiverId === null || valid.length < bestCandidates.length ) {
					bestGiverId = giverId;
					bestCandidates = valid;
					if ( valid.length === 1 ) break;
				}
			}

			if ( !bestGiverId ) return false;

			for ( const receiverId of bestCandidates ) {
				assignedTo.set( bestGiverId, receiverId );
				usedReceivers.add( receiverId );

				if ( solve() ) {
					return true;
				}

				usedReceivers.delete( receiverId );
				assignedTo.delete( bestGiverId );
			}

			return false;
		};

		if ( !solve() ) {
			throw new Error(
				'Con las exclusiones configuradas no existe una combinación válida sin parejas mutuas ni autoasignaciones. Elimina o flexibiliza alguna restricción.',
			);
		}

		return participants.map( ( giver ) => {
			const receiverId = assignedTo.get( giver.participantId );
			const receiver = receiverId ? participantById.get( receiverId ) : undefined;
			if ( !receiver || receiver.participantId === giver.participantId ) {
				throw new Error( 'Error interno de integridad en el sorteo.' );
			}
			return { giver, receiver };
		});
	}
}
