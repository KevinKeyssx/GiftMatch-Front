import 'dotenv/config';
import { json } from '@sveltejs/kit';
import nodemailer from 'nodemailer';
import { verifyBearerHeader } from '#lib/server/firebaseAuthVerify.ts';
import type { RequestHandler } from './$types';

interface ReminderRecipientInput {
  name: string;
  email: string;
}

interface DispatchReminderBody {
  sessionTitle?: unknown;
  eventDate?: unknown;
  eventTime?: unknown;
  eventLocation?: unknown;
  formattedBudget?: unknown;
  subject?: unknown;
  message?: unknown;
  recipients?: unknown;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildReminderHtml(params: {
  recipientName: string;
  sessionTitle: string;
  eventDate: string;
  eventTime: string;
  eventLocation: string;
  formattedBudget: string;
  message: string;
}): string {
  const appUrl = process.env.APP_URL || '';
  const safeAppUrl = /^https?:\/\//i.test(appUrl) ? escapeHtml(appUrl) : '';
  const timeText = params.eventTime ? ` a las ${escapeHtml(params.eventTime)}` : '';
  const safeLocationUrl = /^https?:\/\//i.test(params.eventLocation) ? escapeHtml(params.eventLocation) : '';
  const locationLine = params.eventLocation
    ? safeLocationUrl
      ? `<br/><strong>Lugar / Reunión:</strong> <a href="${safeLocationUrl}" style="color:#be123c;text-decoration:underline;">Abrir ubicación / enlace</a>`
      : `<br/><strong>Lugar:</strong> ${escapeHtml(params.eventLocation)}`
    : '';

  return `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:24px;background:#fdfbf7;font-family:system-ui,-apple-system,sans-serif;color:#1c1917;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e7e5e4;border-radius:12px;padding:32px;">
      <p style="margin:0 0 8px;font-size:13px;color:#be123c;font-weight:600;">GiftMatch</p>
      <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#1c1917;">${escapeHtml(params.sessionTitle)}</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#44403c;">Hola ${escapeHtml(params.recipientName)},</p>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#44403c;white-space:pre-line;">${escapeHtml(params.message)}</p>
      <div style="border-top:1px solid #e7e5e4;border-bottom:1px solid #e7e5e4;padding:12px 0;margin:20px 0;font-size:13px;line-height:1.7;color:#57534e;">
        <strong>Fecha del intercambio:</strong> ${escapeHtml(params.eventDate)}${timeText} &nbsp;·&nbsp;
        <strong>Presupuesto máximo:</strong> ${escapeHtml(params.formattedBudget)}
        ${locationLine}
      </div>
      ${
        safeAppUrl
          ? `<p style="margin:20px 0 0;"><a href="${safeAppUrl}" style="display:inline-block;padding:10px 18px;background:#be123c;color:#ffffff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">Abrir GiftMatch</a></p>`
          : ''
      }
    </div>
  </body>
</html>`;
}

async function sendViaResend(params: {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) throw new Error('RESEND_API_KEY is not configured');

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from: params.from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
      text: params.text,
    }),
  });

  if (!response.ok) {
    const bodyText = await response.text().catch(() => '');
    throw new Error(`Resend API error (${response.status}): ${bodyText.slice(0, 160)}`);
  }
}

export const POST: RequestHandler = async ({ request }) => {
  const verifiedUser = await verifyBearerHeader(request.headers.get('authorization'));
  if (!verifiedUser) {
    return json(
      { error: 'Autenticación requerida con correo verificado para enviar recordatorios.' },
      { status: 401 },
    );
  }

  let body: DispatchReminderBody;
  try {
    body = (await request.json()) as DispatchReminderBody;
  } catch {
    return json({ error: 'Cuerpo JSON inválido.' }, { status: 400 });
  }

  const sessionTitle =
    typeof body.sessionTitle === 'string' ? body.sessionTitle.trim().slice(0, 100) : '';
  const eventDate = typeof body.eventDate === 'string' ? body.eventDate.trim().slice(0, 10) : '';
  const eventTime = typeof body.eventTime === 'string' ? body.eventTime.trim().slice(0, 5) : '';
  const eventLocation =
    typeof body.eventLocation === 'string' ? body.eventLocation.trim().slice(0, 300) : '';
  const formattedBudget =
    typeof body.formattedBudget === 'string' ? body.formattedBudget.trim().slice(0, 40) : '';
  const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 160) : '';
  const message = typeof body.message === 'string' ? body.message.trim().slice(0, 1200) : '';

  if (!sessionTitle || !subject || !message || !Array.isArray(body.recipients)) {
    return json({ error: 'Faltan datos obligatorios para el recordatorio.' }, { status: 400 });
  }

  const validRecipients: ReminderRecipientInput[] = [];
  for (const entry of body.recipients.slice(0, 50)) {
    if (
      entry &&
      typeof entry === 'object' &&
      typeof (entry as ReminderRecipientInput).email === 'string' &&
      typeof (entry as ReminderRecipientInput).name === 'string'
    ) {
      const cleanEmail = (entry as ReminderRecipientInput).email.trim().toLowerCase();
      const cleanName =
        (entry as ReminderRecipientInput).name.trim().slice(0, 100) || 'Participante';
      if (EMAIL_REGEX.test(cleanEmail) && cleanEmail.length <= 160) {
        validRecipients.push({ name: cleanName, email: cleanEmail });
      }
    }
  }

  if (validRecipients.length === 0) {
    return json(
      { error: 'No hay destinatarios con correo electrónico válido.' },
      { status: 400 },
    );
  }

  const fromAddress = process.env.EMAIL_FROM?.trim() || 'GiftMatch <no-reply@example.com>';
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpPort = Number(process.env.SMTP_PORT) || 587;

  try {
    if (resendKey) {
      for (const recipient of validRecipients) {
        const html = buildReminderHtml({
          recipientName: recipient.name,
          sessionTitle,
          eventDate,
          eventTime,
          eventLocation,
          formattedBudget,
          message,
        });
        await sendViaResend({
          from: fromAddress,
          to: recipient.email,
          subject,
          html,
          text: `Hola ${recipient.name},\n\n${message}\n\nFecha: ${eventDate}${eventTime ? ` a las ${eventTime}` : ''} · Presupuesto máximo: ${formattedBudget}${eventLocation ? `\nLugar: ${eventLocation}` : ''}`,
        });
      }
      return json({
        deliveredCount: validRecipients.length,
        deliveryMode: 'resend',
        infoMessage: `Recordatorio enviado por Resend a ${validRecipients.length} participante(s).`,
      });
    }

    if (smtpHost && smtpUser && smtpPass) {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass },
      });

      for (const recipient of validRecipients) {
        const html = buildReminderHtml({
          recipientName: recipient.name,
          sessionTitle,
          eventDate,
          eventTime,
          eventLocation,
          formattedBudget,
          message,
        });
        await transporter.sendMail({
          from: fromAddress,
          to: recipient.email,
          subject,
          html,
          text: `Hola ${recipient.name},\n\n${message}\n\nFecha: ${eventDate}${eventTime ? ` a las ${eventTime}` : ''} · Presupuesto máximo: ${formattedBudget}${eventLocation ? `\nLugar: ${eventLocation}` : ''}`,
        });
      }

      return json({
        deliveredCount: validRecipients.length,
        deliveryMode: 'smtp',
        infoMessage: `Recordatorio enviado por SMTP a ${validRecipients.length} participante(s).`,
      });
    }

    return json({
      deliveredCount: validRecipients.length,
      deliveryMode: 'preview_only',
      infoMessage: `Recordatorio registrado para ${validRecipients.length} participante(s). Agrega RESEND_API_KEY o credenciales SMTP en .env para despachar correos reales.`,
    });
  } catch (error) {
    console.error('Failed to dispatch reminder email:', error);
    return json(
      {
        error:
          'El proveedor de correo rechazó el envío. Revisa tus variables RESEND_API_KEY o SMTP en .env.',
      },
      { status: 502 },
    );
  }
};
