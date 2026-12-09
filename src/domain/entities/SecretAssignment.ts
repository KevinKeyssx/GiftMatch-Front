export interface SecretAssignmentProps {
  readonly id: string;
  readonly sessionId: string;
  readonly adminUid: string;
  readonly giverParticipantId: string;
  readonly giverEmail: string;
  readonly giverName: string;
  readonly receiverParticipantId: string;
  readonly receiverName: string;
  readonly hasRevealed: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * Domain entity representing a private giver-to-receiver Secret Santa match.
 */
export class SecretAssignment {
  public readonly props: SecretAssignmentProps;

  public constructor(props: SecretAssignmentProps) {
    this.props = props;
  }

  public get receiverName(): string {
    return this.props.receiverName;
  }

  public get receiverParticipantId(): string {
    return this.props.receiverParticipantId;
  }
}
