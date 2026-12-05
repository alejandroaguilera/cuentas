import nodemailer, { type Transporter } from "nodemailer";

export function appUrl() {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}

export function inviteUrl(token: string) {
  return `${appUrl()}/invitacion/${token}`;
}

let transporter: Transporter | null = null;
function getTransporter(): Transporter | null {
  if (!process.env.SMTP_HOST) return null;
  if (transporter) return transporter;
  const port = Number(process.env.SMTP_PORT || 587);
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD || "" } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return transporter;
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// Quita saltos de línea para que nada inyecte cabeceras en el asunto.
const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ").trim();

export type InvitationEmail = {
  to: string;
  memberName: string;
  inviterName: string;
  eventName: string;
  url: string;
};

export function renderInvitation({ memberName, inviterName, eventName, url }: InvitationEmail) {
  const subject = oneLine(`${inviterName} te invitó a “${eventName}” en Cuentas`);
  const text = [
    `Hola, ${memberName}:`,
    "",
    `${inviterName} te agregó al evento “${eventName}” en Cuentas, donde llevan juntos los gastos y quién le debe a quién.`,
    "",
    "Abre este link para ver el evento y las cuentas:",
    url,
    "",
    "Si no conoces a esta persona, puedes ignorar este correo.",
    "",
    "— Cuentas",
  ].join("\n");

  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${esc(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f4f2ee;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ee;padding:32px 16px;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e6e2da;">
      <tr><td style="background:#1f3a34;padding:22px 28px;">
        <span style="font-family:Georgia,'Times New Roman',serif;font-size:20px;color:#f4f2ee;letter-spacing:0.3px;">Cuentas</span>
      </td></tr>
      <tr><td style="padding:28px 28px 8px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1d1d1b;">
        <p style="margin:0 0 14px;font-size:16px;line-height:1.5;">Hola, ${esc(memberName)}:</p>
        <p style="margin:0 0 14px;font-size:16px;line-height:1.5;"><strong>${esc(inviterName)}</strong> te agregó al evento</p>
        <p style="margin:0 0 18px;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.3;color:#1f3a34;">${esc(eventName)}</p>
        <p style="margin:0 0 24px;font-size:15px;line-height:1.5;color:#4a4a46;">Ahí van a llevar juntos los gastos y quién le debe a quién.</p>
        <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:10px;background:#1f3a34;">
          <a href="${esc(url)}" style="display:inline-block;padding:13px 24px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">Ver el evento</a>
        </td></tr></table>
        <p style="margin:24px 0 6px;font-size:13px;line-height:1.5;color:#77756f;">Si el botón no funciona, copia este link en tu navegador:</p>
        <p style="margin:0 0 24px;font-size:13px;line-height:1.5;word-break:break-all;"><a href="${esc(url)}" style="color:#1f3a34;">${esc(url)}</a></p>
      </td></tr>
      <tr><td style="padding:16px 28px 24px;border-top:1px solid #eeeae3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#9a978f;">
        Si no conoces a ${esc(inviterName)}, puedes ignorar este correo.
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
  return { subject, text, html };
}

/**
 * Manda la invitación. Nunca lanza: devuelve true solo si el servidor SMTP aceptó el correo.
 * Sin SMTP_HOST no envía nada, deja el link en el log y devuelve false.
 */
export async function sendInvitationEmail(mail: InvitationEmail): Promise<boolean> {
  const t = getTransporter();
  if (!t) {
    console.log(`[email] SMTP_HOST no configurado; invitación para ${mail.to}: ${mail.url}`);
    return false;
  }
  try {
    const { subject, text, html } = renderInvitation(mail);
    const from = process.env.SMTP_FROM || process.env.SMTP_USER || "Cuentas <no-reply@localhost>";
    await t.sendMail({ from, to: mail.to, subject, text, html });
    return true;
  } catch (err) {
    console.error(`[email] No se pudo enviar la invitación a ${mail.to}:`, err);
    return false;
  }
}
