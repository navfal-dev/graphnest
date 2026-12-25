/**
 * The website is static HTML, the same for everyone, and holds both versions of what depends on being signed in, marked
 * `data-when="signed-in"` or `data-when="signed-out"` (globals.css shows one). The session cookie can't be read by scripts, so the
 * proxy sets this one next to it. It only picks what to show: it opens nothing.
 */
export const SIGNED_IN_COOKIE = "graphnest-signed-in";

/**
 * Runs first in <body>, before the first paint, and again when the browser brings a page back from memory with Back or Forward.
 * An app page brought back after signing out still shows the last person's maps, so it is hidden and reloaded, which leads to the login page.
 * After signing in with Google, Netlify copies the used-up codes from Google's address onto ours: they are taken off again.
 */
export const signedInScript = `(function(){function f(e){var on=/(^|; )${SIGNED_IN_COOKIE}=1/.test(document.cookie);document.documentElement.toggleAttribute("data-signed-in",on);if(e&&e.persisted&&!on&&/^\\/app(\\/|$)/.test(location.pathname)){document.body.hidden=true;location.reload()}}f();addEventListener("pageshow",f);var q=new URLSearchParams(location.search);if(q.has("state")&&q.has("code"))history.replaceState(null,"",location.pathname)})()`;
