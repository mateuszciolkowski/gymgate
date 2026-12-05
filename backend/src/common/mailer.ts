/**
 * Outgoing e-mail through Resend's HTTP API (no SDK needed).
 * Env: RESEND_API_KEY, MAIL_FROM (e.g. "GymGate <no-reply@your-domain>").
 * Without a key: tests collect mails in `sentMails`, development logs them, production throws.
 */
export interface Mail {
  to: string;
  subject: string;
  text: string;
  /** Optional HTML body; `text` stays as the plain-text part for clients that block HTML. */
  html?: string;
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

// Always the production PWA: mail clients fetch images through their own proxies, so a localhost URL never loads.
const LOGO_URL = "https://gymgate.vercel.app/mail-logo.png";

export interface MailLayout {
  heading: string;
  /** Paragraphs, plain text: escaped here. */
  paragraphs: string[];
  button?: { label: string; url: string };
  /** Small grey note under the button. */
  note?: string;
}

/**
 * Branded HTML e-mail: table layout and inline styles only, the subset every mail client renders.
 * All text is escaped, so user data (names, addresses) cannot inject markup.
 */
export const renderMailHtml = ({ heading, paragraphs, button, note }: MailLayout): string => {
  const p = (text: string) =>
    `<p style="margin:0 0 16px;font-size:15px;line-height:24px;color:#3F584E;">${escapeHtml(text)}</p>`;
  const cta = button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr><td style="border-radius:12px;background:#10B981;">` +
      `<a href="${escapeHtml(button.url)}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px;">${escapeHtml(button.label)}</a>` +
      `</td></tr></table>` +
      `<p style="margin:0 0 16px;font-size:12px;line-height:18px;color:#789287;">Jeśli przycisk nie działa, skopiuj ten link do przeglądarki:<br>` +
      `<a href="${escapeHtml(button.url)}" style="color:#059669;word-break:break-all;">${escapeHtml(button.url)}</a></p>`
    : "";
  const noteHtml = note
    ? `<p style="margin:16px 0 0;padding-top:16px;border-top:1px solid #E7ECE9;font-size:13px;line-height:20px;color:#789287;">${escapeHtml(note)}</p>`
    : "";
  return `<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(heading)}</title></head>
<body style="margin:0;padding:0;background:#EBEFEC;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EBEFEC;padding:32px 16px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
<tr><td style="background:#090D0C;border-radius:16px 16px 0 0;padding:24px 32px;">
<span style="display:inline-block;padding:6px;border-radius:10px;background:#10B981;vertical-align:middle;line-height:0;"><img src="${LOGO_URL}" width="28" height="28" alt="GymGate" style="display:block;width:28px;height:28px;border:0;"></span>
<span style="font-size:22px;font-weight:800;letter-spacing:-0.5px;color:#F3F8F5;vertical-align:middle;margin-left:10px;">Gym<span style="color:#34D399;">Gate</span></span>
</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 16px 16px;padding:32px;">
<h1 style="margin:0 0 20px;font-size:22px;line-height:30px;color:#0E1714;">${escapeHtml(heading)}</h1>
${paragraphs.map(p).join("")}${cta}${noteHtml}
</td></tr>
<tr><td style="padding:20px 32px;text-align:center;font-size:12px;line-height:18px;color:#789287;">
Wiadomość wysłana automatycznie przez GymGate. Nie odpowiadaj na nią.
</td></tr>
</table></td></tr></table></body></html>`;
};

/** Base URL of the PWA: e-mail links open its pages (reset, confirmation) for both clients. */
export const appUrl = () => (process.env.APP_URL ?? "https://gymgate.vercel.app").replace(/\/+$/, "");

/** Test inbox (NODE_ENV=test only). */
export const sentMails: Mail[] = [];

export const sendMail = async (mail: Mail): Promise<void> => {
  if (process.env.NODE_ENV === "test") {
    sentMails.push(mail);
    return;
  }
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === "production") throw new Error("RESEND_API_KEY is not set: e-mail not sent");
    console.log(`✉️  [dev, not sent] to=${mail.to} subject="${mail.subject}"\n${mail.text}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.MAIL_FROM ?? "GymGate <onboarding@resend.dev>",
      to: [mail.to],
      subject: mail.subject,
      text: mail.text,
      ...(mail.html && { html: mail.html }),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Mail provider answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
};

/** Fire-and-forget: a mail failure must never change the HTTP answer (it could reveal whether an address exists). */
export const sendMailInBackground = (mail: Mail): void => {
  void sendMail(mail).catch((err: unknown) => console.error("Mail send failed:", err instanceof Error ? err.message : err));
};

/** Security notice after any password change (settings or reset link). */
export const passwordChangedMail = (user: { email: string; firstName: string }): Mail => ({
  to: user.email,
  subject: "GymGate: hasło zostało zmienione",
  text:
    `Cześć ${user.firstName},\n\n` +
    `hasło do Twojego konta GymGate zostało zmienione. Pozostałe urządzenia zostały wylogowane.\n` +
    `Jeśli to nie Ty, zresetuj hasło: ${appUrl()}/forgot-password`,
  html: renderMailHtml({
    heading: "Hasło zostało zmienione",
    paragraphs: [`Cześć ${user.firstName},`, "hasło do Twojego konta GymGate zostało zmienione. Pozostałe urządzenia zostały wylogowane."],
    button: { label: "To nie ja: zresetuj hasło", url: `${appUrl()}/forgot-password` },
    note: "Jeśli zmiana była Twoja, nic nie musisz robić.",
  }),
});
