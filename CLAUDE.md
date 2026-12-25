@AGENTS.md

# Graphnest: notes for coding sessions

`HANDOFF.md` has the product, design and decisions. `README.md` has how to run it. This file has what those don't.

## Working rules (from the owner)
- Smallest complete change. Before writing code, check in order: is it needed, is it already in the codebase, does the platform do it, does an installed dependency do it, is it one line. No extras nobody asked for.
- Never cut validation, error handling, security or accessibility to make a change smaller.
- One small test for real logic. Mark known limits as `// shortcut: <limit>, <when to upgrade>`.
- End every reply that changed code with what was skipped or not checked, and the risks.
- **Ask the owner before changing `HANDOFF.md`.**

## Architecture
- `src/core` (pure TS), `src/editor` (React UI) and `src/data-source` must not import Next.js or server code: ESLint enforces it, so the editor can move into a Tauri desktop app. Navigation is passed in through the `Nav` interface (`src/editor/nav.tsx`).
- Every graph edit is a list of ops (`src/core/ops.ts`). `applyOps` returns `{graph, applied, inverse}`; undo applies `inverse`. Edits go through `store.commit` (`src/editor/store.ts`), which applies them at once, queues them in localStorage and saves every 500 ms, rebasing on a 409. The server checks ops with the same reducer.
- Groups never overlap: after an edit that changes a group's outline, `separateGroups` (`src/core/spacing.ts`) pushes other groups at least 120 units away, in the same undo step.
- URLs: website at `/` (`src/app/(site)`), app at `/app`, trial at `/try`. The trial is the same editor on `createLocalDataSource` (localStorage); `/app/save-trial` copies it into the account with `moveProject`.
- Deletes are real (no `deletedAt`), and an image file goes when the last page showing it is deleted. Every write in `src/server/data.ts` starts with `lockUser`, so the per-account limits (`src/server/limits.ts`, off with `ACCOUNT_LIMITS=off`) hold and locks are always taken in the same order. Images are in a bucket when the `S3_` settings are there, else in `uploads/` (`src/server/uploads.ts`). Nothing else may live on one server only: sign-in attempts are counted in the database.
- Signed in or not: website pages are static, so they hold both versions, marked `data-when="signed-in"` / `"signed-out"`; the proxy sets a readable cookie and a script at the top of `<body>` (not `<head>`: Netlify adds a comment there, which breaks hydration) picks one (`src/components/signed-in.ts`). New website routes must be added to the matcher in `src/proxy.ts`.
- Theme: only the website and sign-in pages (`data-site`) have a light mode; in the editor only the canvas background decides. `cacheComponents` keeps pages you left in the document with `display: none`, so never style the app with `:has()` on another page's markup.
- Narrow screens (900 px and less, in `Workspace.tsx` and the `@media` rules of `shell.module.css`; keep them the same): the sidebar is a `<dialog>` menu and the settings open by hand, beside the canvas on tablets and below it on phones (600 px).
- Talking to people: ask with `ConfirmDialog`, never `window.confirm`; a failed save shows over the canvas from `saveError` until it is saved; other failures go to the toast or next to the form, always with what to do.
- Rendering: one world layer; SVG links, DOM nodes and notes. `layout()` (`src/editor/layout.ts`) positions them imperatively: once per change, or every frame when "Nodes drift gently" is on (off by default). Zoom levels: detail ≥ 0.7, compact 0.4–0.7, overview < 0.4 (colour only).

## Gotchas
- Next.js 16: `src/proxy.ts` (not middleware), `cacheComponents` is on, `useParams` needs a Suspense boundary. `pnpm typecheck` runs `next typegen` first.
- React Compiler lint: no reading refs during render, no reassigning variables captured by a memo.
- CSS Modules are in pure mode: every selector needs a local class.
- Pointer capture starts only after a 3 px drag (or for box select or connect), so clicks and double-clicks still reach nodes and notes.
- With "Nodes drift gently" on, browser tests never see nodes "stable": use `reducedMotion: "reduce"` or click by coordinates.

## Before calling a change done
`pnpm typecheck && pnpm lint && pnpm test && pnpm build`, then check it in the browser. Demo data: `pnpm db:seed` with `pnpm dev` running (demo@graphnest.test / demo-pass-123).

## Open with the owner
- Built differently from `HANDOFF.md`, not yet written into it: no immer; the save queue uses localStorage, not IndexedDB; dragging empty canvas pans and Shift+drag box-selects; Group is a command, not a tool; deletes are permanent (no soft delete, no `page_ops` table); a 409 returns the whole graph, not ops; the app lives at `/app`; the trial, account page and limits are new; images can be up to 4 MB, not 5 (Netlify's upload limit); nodes don't drift unless the page setting is on.
