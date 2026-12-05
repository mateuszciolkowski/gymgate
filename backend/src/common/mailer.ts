/**
 * Outgoing e-mail through Resend's HTTP API (no SDK needed).
 * Env: RESEND_API_KEY, MAIL_FROM (e.g. "GymGate <no-reply@your-domain>").
 * Without a key: tests collect mails in `sentMails`, development logs them, production throws.
 */
export interface Mail {
  to: string;
  subject: string;
  text: string;
}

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
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Mail provider answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
};
