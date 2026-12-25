import { createAuthClient } from "better-auth/react";

const offline = JSON.stringify({ code: "OFFLINE", message: "We couldn't reach Graphnest. Check your connection and try again." });

export const authClient = createAuthClient({
  fetchOptions: {
    // Without this, a lost connection throws instead of coming back as an `error` the forms can show.
    customFetchImpl: (input, init) =>
      fetch(input, init).catch(() => new Response(offline, { status: 503, headers: { "content-type": "application/json" } })),
  },
});

/** What a sign-in form says about a failed request. */
export const authMessage = (error: { status: number; message?: string }) =>
  error.status === 429 ? "Too many tries. Wait a minute, then try again."
  : error.status === 503 && error.message ? error.message
  : "Something went wrong. Please try again.";
