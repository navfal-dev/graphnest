const sent = new Set<string>();

/**
 * Emails the owner (ADMIN_EMAIL) that something broke, at most once an hour for each kind of error: Resend drops a repeated key, so
 * that holds however many servers run. Never throws. Without EMAIL_FROM it uses Resend's shared sender, which only delivers to the
 * address of your own Resend account.
 */
export async function alertOwner(where: string, error: unknown): Promise<void> {
  const { RESEND_API_KEY, ADMIN_EMAIL, EMAIL_FROM } = process.env;
  if (!RESEND_API_KEY || !ADMIN_EMAIL) return;
  // A failed query's own message lists what people typed, after its first line. Its cause says what went wrong.
  const e = (error instanceof Error && error.cause ? error.cause : error) as { name?: string; code?: string; message?: string } | null;
  const what = [e?.name, e?.code, e?.message ?? String(e)].filter(Boolean).join(" ").split("\n")[0].slice(0, 200);
  const key = encodeURIComponent(`${new Date().toISOString().slice(0, 13)} ${what.replace(/".*?"|\d+/g, "")}`).slice(0, 256);
  if (sent.has(key)) return;
  sent.add(key);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${RESEND_API_KEY}`, "content-type": "application/json", "idempotency-key": key },
      body: JSON.stringify({
        from: EMAIL_FROM || "Graphnest <onboarding@resend.dev>", to: ADMIN_EMAIL, subject: "Graphnest: something broke",
        text: `${what}\n\nWhere: ${where}\nWhen: ${new Date().toUTCString()}\n\nThe server's log has the details. If it keeps happening, you'll get this again in an hour.\n`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok && res.status !== 409) console.error(`Error alert failed: ${res.status} ${await res.text()}`); // 409: another server sent it
  } catch (e) {
    console.error("Error alert failed", e);
  }
}
