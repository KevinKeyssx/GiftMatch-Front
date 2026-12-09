import type { QueryClient } from '@tanstack/svelte-query';

export const queryKeys = {
	adminSessions       : ( uid: string ) => [ 'sobre-secreto', 'adminSessions', uid ] as const,
	myMemberships       : ( email: string ) => [ 'sobre-secreto', 'myMemberships', email.toLowerCase() ] as const,
	sessionAdminDetail  : ( sessionId: string, adminUid: string ) =>
		[ 'sobre-secreto', 'sessionAdminDetail', sessionId, adminUid ] as const,
	sessionByCode       : ( joinCode: string ) =>
		[ 'sobre-secreto', 'sessionByCode', joinCode.trim().toUpperCase() ] as const,
	roomProfiles        : ( sessionId: string ) =>
		[ 'sobre-secreto', 'roomProfiles', sessionId ] as const,
	myMembershipInRoom  : ( sessionId: string, uid: string ) =>
		[ 'sobre-secreto', 'myMembershipInRoom', sessionId, uid ] as const,
	myWishlist          : ( sessionId: string, participantId: string ) =>
		[ 'sobre-secreto', 'myWishlist', sessionId, participantId ] as const,
	myAssignment        : ( sessionId: string, participantId: string ) =>
		[ 'sobre-secreto', 'myAssignment', sessionId, participantId ] as const,
};

export async function invalidateWorkspaceQueries(
	queryClient: QueryClient,
	uid: string,
	email: string,
): Promise<void> {
	await Promise.all([
		queryClient.invalidateQueries({ queryKey: queryKeys.adminSessions( uid ) }),
		queryClient.invalidateQueries({ queryKey: queryKeys.myMemberships( email ) }),
	]);
}

export async function invalidateSessionDetailQueries(
	queryClient: QueryClient,
	sessionId: string,
	adminUid: string,
): Promise<void> {
	await Promise.all([
		queryClient.invalidateQueries({
			queryKey : queryKeys.sessionAdminDetail( sessionId, adminUid ),
		}),
		queryClient.invalidateQueries({
			queryKey : queryKeys.roomProfiles( sessionId ),
		}),
	]);
}

export async function invalidateAllSessionQueries(
	queryClient: QueryClient,
	params: {
		readonly uid            : string;
		readonly email          : string;
		readonly sessionId      : string;
		readonly participantId? : string | null;
	},
): Promise<void> {
	const tasks: Array<Promise<void>> = [
		queryClient.invalidateQueries({ queryKey: queryKeys.adminSessions( params.uid ) }),
		queryClient.invalidateQueries({ queryKey: queryKeys.myMemberships( params.email ) }),
		queryClient.invalidateQueries({
			queryKey : [ 'sobre-secreto', 'sessionAdminDetail', params.sessionId ],
		}),
		queryClient.invalidateQueries({
			queryKey : queryKeys.roomProfiles( params.sessionId ),
		}),
		queryClient.invalidateQueries({
			queryKey : queryKeys.myMembershipInRoom( params.sessionId, params.uid ),
		}),
	];

	if ( params.participantId ) {
		tasks.push(
			queryClient.invalidateQueries({
				queryKey : queryKeys.myWishlist( params.sessionId, params.participantId ),
			}),
			queryClient.invalidateQueries({
				queryKey : queryKeys.myAssignment( params.sessionId, params.participantId ),
			}),
		);
	}

	await Promise.all( tasks );
}
