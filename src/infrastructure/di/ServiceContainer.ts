import { type IAuthService } from '../../application/ports/IAuthService.ts';
import { type IEmailNotifier } from '../../application/ports/IEmailNotifier.ts';
import { type IGiftImageUploader } from '../../application/ports/IGiftImageUploader.ts';
import { ClaimParticipantProfileUseCase } from '../../application/use-cases/ClaimParticipantProfileUseCase.ts';
import { CreateSessionUseCase } from '../../application/use-cases/CreateSessionUseCase.ts';
import { DeleteSessionUseCase } from '../../application/use-cases/DeleteSessionUseCase.ts';
import { ExecuteSecretDrawUseCase } from '../../application/use-cases/ExecuteSecretDrawUseCase.ts';
import { GetAdminDrawResultsUseCase } from '../../application/use-cases/GetAdminDrawResultsUseCase.ts';
import { JoinSessionByCodeUseCase } from '../../application/use-cases/JoinSessionByCodeUseCase.ts';
import { ManageParticipantsUseCase } from '../../application/use-cases/ManageParticipantsUseCase.ts';
import { ManageRemindersUseCase } from '../../application/use-cases/ManageRemindersUseCase.ts';
import { ModerateParticipantWishlistUseCase } from '../../application/use-cases/ModerateParticipantWishlistUseCase.ts';
import { PreviewSecretDrawUseCase } from '../../application/use-cases/PreviewSecretDrawUseCase.ts';
import { ResendDrawNotificationsUseCase } from '../../application/use-cases/ResendDrawNotificationsUseCase.ts';
import { RevealMyAssignmentUseCase } from '../../application/use-cases/RevealMyAssignmentUseCase.ts';
import { SelfRegisterParticipantUseCase } from '../../application/use-cases/SelfRegisterParticipantUseCase.ts';
import { UpdateGiftWishlistUseCase } from '../../application/use-cases/UpdateGiftWishlistUseCase.ts';
import { UpdateSessionExclusionsUseCase } from '../../application/use-cases/UpdateSessionExclusionsUseCase.ts';
import { UpdateSessionUseCase } from '../../application/use-cases/UpdateSessionUseCase.ts';
import { type IAssignmentRepository } from '../../domain/repositories/IAssignmentRepository.ts';
import { type IReminderRepository } from '../../domain/repositories/IReminderRepository.ts';
import { type ISessionRepository } from '../../domain/repositories/ISessionRepository.ts';
import { type IWishlistRepository } from '../../domain/repositories/IWishlistRepository.ts';
import { AutomaticBudgetCalculator } from '../../domain/services/AutomaticBudgetCalculator.ts';
import { ReminderScheduleFactory } from '../../domain/services/ReminderScheduleFactory.ts';
import { SecretSantaDrawService } from '../../domain/services/SecretSantaDrawService.ts';
import { HttpEmailNotifier } from '../email/HttpEmailNotifier.ts';
import { FirebaseAuthService } from '../firebase/FirebaseAuthService.ts';
import { FirestoreAssignmentRepository } from '../firebase/FirestoreAssignmentRepository.ts';
import { FirestoreReminderRepository } from '../firebase/FirestoreReminderRepository.ts';
import { FirestoreSessionRepository } from '../firebase/FirestoreSessionRepository.ts';
import { FirestoreWishlistRepository } from '../firebase/FirestoreWishlistRepository.ts';
import { HttpGiftImageUploader } from '../media/HttpGiftImageUploader.ts';

export interface AppServiceContainer {
	readonly authService                    : IAuthService;
	readonly sessionRepo                    : ISessionRepository;
	readonly wishlistRepo                   : IWishlistRepository;
	readonly assignmentRepo                 : IAssignmentRepository;
	readonly reminderRepo                   : IReminderRepository;
	readonly emailNotifier                  : IEmailNotifier;
	readonly giftImageUploader              : IGiftImageUploader;
	readonly budgetCalculator               : AutomaticBudgetCalculator;
	readonly drawService                    : SecretSantaDrawService;
	readonly reminderFactory                : ReminderScheduleFactory;
	readonly createSessionUseCase           : CreateSessionUseCase;
	readonly updateSessionUseCase           : UpdateSessionUseCase;
	readonly updateSessionExclusionsUseCase : UpdateSessionExclusionsUseCase;
	readonly deleteSessionUseCase           : DeleteSessionUseCase;
	readonly manageParticipantsUseCase      : ManageParticipantsUseCase;
	readonly joinSessionByCodeUseCase       : JoinSessionByCodeUseCase;
	readonly selfRegisterParticipantUseCase : SelfRegisterParticipantUseCase;
	readonly claimParticipantProfileUseCase : ClaimParticipantProfileUseCase;
	readonly previewSecretDrawUseCase       : PreviewSecretDrawUseCase;
	readonly executeSecretDrawUseCase       : ExecuteSecretDrawUseCase;
	readonly resendDrawNotificationsUseCase : ResendDrawNotificationsUseCase;
	readonly getAdminDrawResultsUseCase     : GetAdminDrawResultsUseCase;
	readonly revealMyAssignmentUseCase        : RevealMyAssignmentUseCase;
	readonly updateGiftWishlistUseCase        : UpdateGiftWishlistUseCase;
	readonly moderateParticipantWishlistUseCase : ModerateParticipantWishlistUseCase;
	readonly manageRemindersUseCase           : ManageRemindersUseCase;
}

/**
 * Composition Root wiring domain services, repositories, and application use cases.
 */
export function createServiceContainer(): AppServiceContainer {
	const authService: IAuthService = new FirebaseAuthService();
	const sessionRepo: ISessionRepository = new FirestoreSessionRepository();
	const wishlistRepo: IWishlistRepository = new FirestoreWishlistRepository();
	const assignmentRepo: IAssignmentRepository = new FirestoreAssignmentRepository();
	const reminderRepo: IReminderRepository = new FirestoreReminderRepository();
	const emailNotifier: IEmailNotifier = new HttpEmailNotifier();
	const giftImageUploader: IGiftImageUploader = new HttpGiftImageUploader( authService );

	const budgetCalculator = new AutomaticBudgetCalculator();
	const drawService = new SecretSantaDrawService();
	const reminderFactory = new ReminderScheduleFactory();

	const createSessionUseCase = new CreateSessionUseCase(
		sessionRepo,
		reminderRepo,
		budgetCalculator,
		reminderFactory,
	);
	const updateSessionUseCase = new UpdateSessionUseCase( sessionRepo, budgetCalculator );
	const updateSessionExclusionsUseCase = new UpdateSessionExclusionsUseCase( sessionRepo );
	const deleteSessionUseCase = new DeleteSessionUseCase( sessionRepo );
	const manageParticipantsUseCase = new ManageParticipantsUseCase( sessionRepo );
	const joinSessionByCodeUseCase = new JoinSessionByCodeUseCase( sessionRepo );
	const selfRegisterParticipantUseCase = new SelfRegisterParticipantUseCase( sessionRepo );
	const claimParticipantProfileUseCase = new ClaimParticipantProfileUseCase( sessionRepo );
	const previewSecretDrawUseCase = new PreviewSecretDrawUseCase( drawService );
	const executeSecretDrawUseCase = new ExecuteSecretDrawUseCase(
		drawService,
		assignmentRepo,
		sessionRepo,
		emailNotifier,
		authService,
	);
	const resendDrawNotificationsUseCase = new ResendDrawNotificationsUseCase(
		assignmentRepo,
		sessionRepo,
		emailNotifier,
		authService,
	);
	const getAdminDrawResultsUseCase = new GetAdminDrawResultsUseCase( assignmentRepo );
	const revealMyAssignmentUseCase = new RevealMyAssignmentUseCase( assignmentRepo, wishlistRepo );
	const updateGiftWishlistUseCase = new UpdateGiftWishlistUseCase( wishlistRepo );
	const moderateParticipantWishlistUseCase = new ModerateParticipantWishlistUseCase( wishlistRepo );
	const manageRemindersUseCase = new ManageRemindersUseCase(
		reminderRepo,
		emailNotifier,
		authService,
	);

	return {
		authService,
		sessionRepo,
		wishlistRepo,
		assignmentRepo,
		reminderRepo,
		emailNotifier,
		giftImageUploader,
		budgetCalculator,
		drawService,
		reminderFactory,
		createSessionUseCase,
		updateSessionUseCase,
		updateSessionExclusionsUseCase,
		deleteSessionUseCase,
		manageParticipantsUseCase,
		joinSessionByCodeUseCase,
		selfRegisterParticipantUseCase,
		claimParticipantProfileUseCase,
		previewSecretDrawUseCase,
		executeSecretDrawUseCase,
		resendDrawNotificationsUseCase,
		getAdminDrawResultsUseCase,
		revealMyAssignmentUseCase,
		updateGiftWishlistUseCase,
		moderateParticipantWishlistUseCase,
		manageRemindersUseCase,
	};
}
