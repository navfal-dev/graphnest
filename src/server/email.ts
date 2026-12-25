import "server-only";

export const emailEnabled = Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

/**
 * Sends one plain-text email with a link through Resend. Without RESEND_API_KEY and EMAIL_FROM it writes the link to the server
 * log instead, so a self-hosted copy still works. Never throws: the caller must not reveal whether an address has an account.
 */
export async function sendLink(to: string, subject: string, text: string, link: string): Promise<void> {
  if (!emailEnabled) {
    console.info(`[email not set up] ${subject}: ${link}`);
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text: `${text}\n\n${link}\n` }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error(`Email "${subject}" failed: ${res.status} ${await res.text()}`);
  } catch (e) {
    console.error(`Email "${subject}" failed`, e);
  }
}
