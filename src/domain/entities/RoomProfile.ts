export interface RoomProfileProps {
	readonly participantId : string;
	readonly sessionId     : string;
	readonly adminUid      : string;
	readonly displayName   : string;
	readonly isClaimed     : boolean;
	readonly claimedByUid  : string | null;
	readonly requiresPin   : boolean;
	readonly updatedAt     : Date;
}

/**
 * Public non-PII room directory entry allowing guests in a session
 * to recognize their name without exposing emails or wishlists.
 */
export class RoomProfile {
	public readonly props: RoomProfileProps;

	public constructor( props: RoomProfileProps ) {
		this.props = props;
	}

	public get participantId(): string {
		return this.props.participantId;
	}

	public get displayName(): string {
		return this.props.displayName;
	}

	public get isClaimed(): boolean {
		return this.props.isClaimed;
	}

	public get requiresPin(): boolean {
		return this.props.requiresPin;
	}

	public isOwnedByUid( uid: string | null | undefined ): boolean {
		return Boolean( uid && this.props.claimedByUid === uid );
	}
}
