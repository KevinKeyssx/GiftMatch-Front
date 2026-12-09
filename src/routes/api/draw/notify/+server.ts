import 'dotenv/config';
import { json } from '@sveltejs/kit';
import nodemailer from 'nodemailer';
import { verifyBearerHeader } from '#lib/server/firebaseAuthVerify.ts';
import type { RequestHandler } from './$types';

interface DrawNotificationItem {
	giverName           : string;
	giverEmail          : string;
	receiverName        : string;
	recipientBio        : string;
	giftIdeasSummary    : string;
	recipientAvoidItems : string[];
}

interface DispatchDrawBody {
	sessionTitle?    : unknown;
	eventDate?       : unknown;
	eventTime?       : unknown;
	eventLocation?   : unknown;
	formattedBudget? : unknown;
	roomUrl?         : unknown;
	notifications?   : unknown;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml( raw: string ): string {
	return raw
		.replace( /&/g, '&amp;' )
		.replace( /</g, '&lt;' )
		.replace( />/g, '&gt;' )
		.replace( /"/g, '&quot;' )
		.replace( /'/g, '&#39;' );
}

function resolveSafeUrl( rawUrl: string ): string {
	const trimmed = rawUrl.trim();
	return /^https?:\/\/[^\s]+$/i.test( trimmed ) ? trimmed : '';
}

function resolveSafeRoomUrl( rawRoomUrl: string ): string {
	const direct = resolveSafeUrl( rawRoomUrl );
	if ( direct ) return direct;
	return resolveSafeUrl( process.env.APP_URL?.trim() || '' );
}

function buildLocationHtml( location: string ): string {
	if ( !location ) return '';
	const safeUrl = resolveSafeUrl( location );
	if ( safeUrl ) {
		const escaped = escapeHtml( safeUrl );
		return `<br/><strong>Lugar / Reunión:</strong> <a href="${escaped}" style="color:#be123c;text-decoration:underline;">Abrir ubicación / enlace</a>`;
	}
	return `<br/><strong>Lugar:</strong> ${escapeHtml( location )}`;
}

function buildDrawEmailHtml( params: {
	giverName           : string;
	receiverName        : string;
	recipientBio        : string;
	giftIdeasSummary    : string;
	recipientAvoidItems : readonly string[];
	sessionTitle        : string;
	eventDate           : string;
	eventTime           : string;
	eventLocation       : string;
	formattedBudget     : string;
	roomUrl             : string;
}): string {
	const safeRoomUrl = params.roomUrl ? escapeHtml( params.roomUrl ) : '';
	const timeText = params.eventTime ? ` a las ${escapeHtml( params.eventTime )}` : '';
	const bioHtml = params.recipientBio
		? `<p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#44403c;"><strong>Sobre ${escapeHtml( params.receiverName )}:</strong><br/>${escapeHtml( params.recipientBio )}</p>`
		: '';
	const avoidHtml =
		params.recipientAvoidItems.length > 0
			? `<div style="margin:14px 0;padding:12px 14px;border-radius:8px;background:#fffbeb;border:1px solid #fde68a;font-size:13px;color:#78350f;"><strong>Evitar regalar:</strong> ${params.recipientAvoidItems.map( escapeHtml ).join( ' · ' )}</div>`
			: '';

	return `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:24px;background:#fdfbf7;font-family:system-ui,-apple-system,sans-serif;color:#1c1917;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e7e5e4;border-radius:12px;padding:32px;">
      <p style="margin:0 0 8px;font-size:13px;color:#be123c;font-weight:600;">GiftMatch</p>
      <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#1c1917;">¡El sorteo de ${escapeHtml( params.sessionTitle )} está listo!</h1>
      <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#44403c;">Hola ${escapeHtml( params.giverName )},</p>
      <div style="margin:18px 0;padding:18px;border-radius:10px;background:#fff1f2;border:1px solid #fecdd3;">
        <p style="margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:#9f1239;font-weight:600;">Tu persona asignada</p>
        <p style="margin:0;font-size:20px;font-weight:700;color:#881337;">${escapeHtml( params.receiverName )}</p>
      </div>
      ${bioHtml}
      <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#44403c;white-space:pre-line;"><strong>Ideas de regalo actuales:</strong>\n${escapeHtml( params.giftIdeasSummary )}</p>
      ${avoidHtml}
      <div style="border-top:1px solid #e7e5e4;border-bottom:1px solid #e7e5e4;padding:12px 0;margin:20px 0;font-size:13px;line-height:1.7;color:#57534e;">
        <strong>Fecha del intercambio:</strong> ${escapeHtml( params.eventDate )}${timeText} &nbsp;·&nbsp;
        <strong>Presupuesto máximo:</strong> ${escapeHtml( params.formattedBudget )}
        ${buildLocationHtml( params.eventLocation )}
      </div>
      ${
		safeRoomUrl
			? `<p style="margin:20px 0 0;"><a href="${safeRoomUrl}" style="display:inline-block;padding:11px 20px;background:#be123c;color:#ffffff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">Entrar a la sala y ver actualizaciones</a></p>`
			: ''
      }
    </div>
  </body>
</html>`;
}

function buildDrawEmailText( params: {
	item            : DrawNotificationItem;
	eventDate       : string;
	eventTime       : string;
	eventLocation   : string;
	formattedBudget : string;
	roomUrl         : string;
}): string {
	const bioPart = params.item.recipientBio
		? `\n\nSobre ${params.item.receiverName}:\n${params.item.recipientBio}`
		: '';
	const avoidPart =
		params.item.recipientAvoidItems.length > 0
			? `\n\nEvitar regalar: ${params.item.recipientAvoidItems.join( ', ' )}`
			: '';
	const timePart = params.eventTime ? ` a las ${params.eventTime}` : '';
	const locationPart = params.eventLocation ? `\nLugar: ${params.eventLocation}` : '';
	const roomPart = params.roomUrl ? `\n\nEntra a la sala: ${params.roomUrl}` : '';

	return `Hola ${params.item.giverName},\n\nTe tocó regalar a: ${params.item.receiverName}.${bioPart}\n\nIdeas de regalo actuales:\n${params.item.giftIdeasSummary}${avoidPart}\n\nFecha: ${params.eventDate}${timePart} · Presupuesto máximo: ${params.formattedBudget}${locationPart}${roomPart}`;
}

async function sendViaResend( params: {
	from    : string;
	to      : string;
	subject : string;
	html    : string;
	text    : string;
}): Promise<void> {
	const apiKey = process.env.RESEND_API_KEY?.trim();
	if ( !apiKey ) throw new Error( 'RESEND_API_KEY is not configured' );

	const response = await fetch( 'https://api.resend.com/emails', {
		method  : 'POST',
		headers : {
			'Content-Type' : 'application/json',
			Authorization  : `Bearer ${apiKey}`,
		},
		body: JSON.stringify({
			from    : params.from,
			to      : [ params.to ],
			subject : params.subject,
			html    : params.html,
			text    : params.text,
		}),
	});

	if ( !response.ok ) {
		const bodyText = await response.text().catch( () => '' );
		throw new Error( `Resend API error (${response.status}): ${bodyText.slice( 0, 160 )}` );
	}
}

export const POST: RequestHandler = async ({ request }) => {
	const verifiedUser = await verifyBearerHeader( request.headers.get( 'authorization' ) );
	if ( !verifiedUser ) {
		return json(
			{ error: 'Autenticación de administrador verificada requerida para enviar resultados.' },
			{ status: 401 },
		);
	}

	let body: DispatchDrawBody;
	try {
		body = ( await request.json() ) as DispatchDrawBody;
	} catch {
		return json({ error: 'Cuerpo JSON inválido.' }, { status: 400 });
	}

	const sessionTitle =
		typeof body.sessionTitle === 'string' ? body.sessionTitle.trim().slice( 0, 100 ) : '';
	const eventDate = typeof body.eventDate === 'string' ? body.eventDate.trim().slice( 0, 10 ) : '';
	const eventTime = typeof body.eventTime === 'string' ? body.eventTime.trim().slice( 0, 5 ) : '';
	const eventLocation =
		typeof body.eventLocation === 'string' ? body.eventLocation.trim().slice( 0, 300 ) : '';
	const formattedBudget =
		typeof body.formattedBudget === 'string' ? body.formattedBudget.trim().slice( 0, 40 ) : '';
	const roomUrl = resolveSafeRoomUrl( typeof body.roomUrl === 'string' ? body.roomUrl : '' );

	if ( !sessionTitle || !Array.isArray( body.notifications ) ) {
		return json({ error: 'Faltan datos obligatorios para notificar el sorteo.' }, { status: 400 });
	}

	const validNotifications: DrawNotificationItem[] = [];
	for ( const entry of body.notifications.slice( 0, 50 ) ) {
		if ( !entry || typeof entry !== 'object' ) continue;
		const item = entry as Partial<DrawNotificationItem>;
		if (
			typeof item.giverEmail !== 'string' ||
			typeof item.giverName !== 'string' ||
			typeof item.receiverName !== 'string'
		) {
			continue;
		}
		const cleanEmail = item.giverEmail.trim().toLowerCase();
		if ( !EMAIL_REGEX.test( cleanEmail ) || cleanEmail.length > 160 ) continue;
		const avoidItems = Array.isArray( item.recipientAvoidItems )
			? item.recipientAvoidItems
					.filter( ( x ): x is string => typeof x === 'string' )
					.map( ( x ) => x.trim().slice( 0, 80 ) )
					.filter( ( x ) => x.length > 0 )
					.slice( 0, 15 )
			: [];

		validNotifications.push({
			giverName           : item.giverName.trim().slice( 0, 100 ) || 'Participante',
			giverEmail          : cleanEmail,
			receiverName        : item.receiverName.trim().slice( 0, 100 ) || 'Amigo Secreto',
			recipientBio        :
				typeof item.recipientBio === 'string' ? item.recipientBio.trim().slice( 0, 500 ) : '',
			giftIdeasSummary    :
				typeof item.giftIdeasSummary === 'string' && item.giftIdeasSummary.trim().length > 0
					? item.giftIdeasSummary.trim().slice( 0, 800 )
					: 'Aún no ha agregado ideas de regalo. Puedes revisar actualizaciones en la sala.',
			recipientAvoidItems : avoidItems,
		});
	}

	if ( validNotifications.length === 0 ) {
		return json(
			{ error: 'No hay participantes con correo válido para notificar.' },
			{ status: 400 },
		);
	}

	const fromAddress = process.env.EMAIL_FROM?.trim() || 'GiftMatch <no-reply@example.com>';
	const resendKey = process.env.RESEND_API_KEY?.trim();
	const smtpHost = process.env.SMTP_HOST?.trim();
	const smtpUser = process.env.SMTP_USER?.trim();
	const smtpPass = process.env.SMTP_PASS?.trim();
	const smtpPort = Number( process.env.SMTP_PORT ) || 587;
	const subject = `GiftMatch: Resultado de "${sessionTitle}"`;

	try {
		if ( resendKey ) {
			for ( const item of validNotifications ) {
				const html = buildDrawEmailHtml({
					giverName           : item.giverName,
					receiverName        : item.receiverName,
					recipientBio        : item.recipientBio,
					giftIdeasSummary    : item.giftIdeasSummary,
					recipientAvoidItems : item.recipientAvoidItems,
					sessionTitle,
					eventDate,
					eventTime,
					eventLocation,
					formattedBudget,
					roomUrl,
				});
				const text = buildDrawEmailText({
					item,
					eventDate,
					eventTime,
					eventLocation,
					formattedBudget,
					roomUrl,
				});
				await sendViaResend({
					from : fromAddress,
					to   : item.giverEmail,
					subject,
					html,
					text,
				});
			}
			return json({
				deliveredCount : validNotifications.length,
				deliveryMode   : 'resend',
				infoMessage    : `Se envió el resultado por Resend a ${validNotifications.length} participante(s).`,
			});
		}

		if ( smtpHost && smtpUser && smtpPass ) {
			const transporter = nodemailer.createTransport({
				host   : smtpHost,
				port   : smtpPort,
				secure : smtpPort === 465,
				auth   : { user: smtpUser, pass: smtpPass },
			});

			for ( const item of validNotifications ) {
				const html = buildDrawEmailHtml({
					giverName           : item.giverName,
					receiverName        : item.receiverName,
					recipientBio        : item.recipientBio,
					giftIdeasSummary    : item.giftIdeasSummary,
					recipientAvoidItems : item.recipientAvoidItems,
					sessionTitle,
					eventDate,
					eventTime,
					eventLocation,
					formattedBudget,
					roomUrl,
				});
				const text = buildDrawEmailText({
					item,
					eventDate,
					eventTime,
					eventLocation,
					formattedBudget,
					roomUrl,
				});
				await transporter.sendMail({
					from : fromAddress,
					to   : item.giverEmail,
					subject,
					html,
					text,
				});
			}
			return json({
				deliveredCount : validNotifications.length,
				deliveryMode   : 'smtp',
				infoMessage    : `Se envió el resultado por SMTP a ${validNotifications.length} participante(s).`,
			});
		}

		return json({
			deliveredCount : validNotifications.length,
			deliveryMode   : 'preview_only',
			infoMessage    : `Sorteo completado. No hay RESEND_API_KEY ni SMTP configurado en .env, así que no se enviaron correos reales (${validNotifications.length} pendiente(s)).`,
		});
	} catch ( error ) {
		console.error( 'Failed to dispatch draw emails:', error );
		return json({
			deliveredCount : 0,
			deliveryMode   : 'preview_only',
			infoMessage    :
				'El sorteo se guardó correctamente, pero el proveedor de correo rechazó el envío automático.',
		});
	}
};
