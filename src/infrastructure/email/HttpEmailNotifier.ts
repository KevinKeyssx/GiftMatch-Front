import {
	type DispatchDrawEmailsPayload,
	type DispatchDrawEmailsResult,
	type DispatchReminderEmailPayload,
	type DispatchReminderEmailResult,
	type IEmailNotifier,
} from '../../application/ports/IEmailNotifier.ts';

/**
 * Infrastructure adapter communicating with the SvelteKit email dispatch routes.
 * Keeps SMTP / Resend secrets strictly on the server side.
 */
export class HttpEmailNotifier implements IEmailNotifier {
	public async dispatchReminder(
		payload: DispatchReminderEmailPayload,
		authToken: string,
	): Promise<DispatchReminderEmailResult> {
		const response = await fetch( '/api/reminders/dispatch', {
			method  : 'POST',
			headers : {
				'Content-Type' : 'application/json',
				Authorization  : `Bearer ${authToken}`,
			},
			body: JSON.stringify( payload ),
		});

		const data = ( await response.json().catch( () => ({}) ) ) as Partial<DispatchReminderEmailResult> & {
			error?: string;
		};

		if ( !response.ok ) {
			throw new Error( data.error || 'No se pudo procesar el envío de recordatorios por correo.' );
		}

		return {
			deliveredCount : Number( data.deliveredCount ?? payload.recipients.length ),
			deliveryMode   : data.deliveryMode ?? 'preview_only',
			infoMessage    : data.infoMessage || 'Recordatorio procesado correctamente.',
		};
	}

	public async dispatchDrawResults(
		payload: DispatchDrawEmailsPayload,
		authToken: string,
	): Promise<DispatchDrawEmailsResult> {
		const response = await fetch( '/api/draw/notify', {
			method  : 'POST',
			headers : {
				'Content-Type' : 'application/json',
				Authorization  : `Bearer ${authToken}`,
			},
			body: JSON.stringify( payload ),
		});

		const data = ( await response.json().catch( () => ({}) ) ) as Partial<DispatchDrawEmailsResult> & {
			error?: string;
		};

		if ( !response.ok ) {
			throw new Error( data.error || 'No se pudo procesar el envío de resultados del sorteo.' );
		}

		return {
			deliveredCount : Number( data.deliveredCount ?? payload.notifications.length ),
			deliveryMode   : data.deliveryMode ?? 'preview_only',
			infoMessage    : data.infoMessage || 'Resultados del sorteo procesados.',
		};
	}
}
