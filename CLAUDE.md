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
- Rendering: one world layer; SVG links, DOM nodes and notes. `layout()` (`src/editor/layout.ts`) positions them imperatively every frame while nodes drift. Zoom levels: detail ≥ 0.7, compact 0.4–0.7, overview < 0.4 (colour only).

## Gotchas
- Next.js 16: `src/proxy.ts` (not middleware), `cacheComponents` is on, `useParams` needs a Suspense boundary. `pnpm typecheck` runs `next typegen` first.
- React Compiler lint: no reading refs during render, no reassigning variables captured by a memo.
- CSS Modules are in pure mode: every selector needs a local class.
- Pointer capture starts only after a 3 px drag (or for box select or connect), so clicks and double-clicks still reach nodes and notes.
- Nodes drift forever, so browser tests never see them "stable": use `reducedMotion: "reduce"` or click by coordinates.

## Before calling a change done
`pnpm typecheck && pnpm lint && pnpm test && pnpm build`, then check it in the browser. Demo data: `pnpm db:seed` with `pnpm dev` running (demo@graphnest.test / demo-pass-123).

## Open with the owner
- Built differently from `HANDOFF.md`, not yet written into it: no immer; the save queue uses localStorage, not IndexedDB; dragging empty canvas pans and Shift+drag box-selects; Group is a command, not a tool.
- No git remote yet.
