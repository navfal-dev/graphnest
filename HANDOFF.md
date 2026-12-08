# Graphnest — Build Handoff

> Everything needed to start building the Graphnest web app. Hand this file to whoever (or whichever coding agent) builds v1.

| | |
|---|---|
| **Product** | Graphnest, a visual graph / relationship-map editor (formerly "Constellate") |
| **Owner** | Navfal |
| **Design source** | Claude Design canvas "Graphnest — Design": https://claude.ai/artifact/PbEkKySJFbS92ZreY8724A |
| **Status** | Building v1. Decisions updated 2026-12-08 (see §2: Better Auth, one app, plain CSS) |
| **Scope of this handoff** | The **main app** (editor + data + auth). Marketing pages come later. |

---

## 1. What Graphnest is

A canvas app for mapping **things and how they connect**: people, companies, characters, references, vendors. Users build graphs of **nodes** and **links**, cluster nodes into **groups**, and pin **notes**. The look is a calm, glowing "constellation": dark canvas, coloured nodes, soft drift.

Example uses shown in the design: a startup ecosystem (founders → companies → investors → press), a family tree, research references, a vendor map, a novel's character web.

### Structure (Figma-like)

```
Workspace (user)
└── Project            e.g. "Startup ecosystem"
    └── Page           e.g. "Overview", "Money trail", "Press & events"
        ├── Groups     e.g. Founders, Companies, Investors, Media & Events
        ├── Nodes
        ├── Links (edges)
        └── Notes
```

- A **project** has many **pages**. Each page is its **own canvas** with its own nodes, links, groups, notes, background and viewport.
- The left sidebar shows the project switcher, the page list, and **"Groups on this page"**.
- In the design demo, pages show slices of one shared node set. **In the real app each page owns its own graph.** Cross-page references are a later feature (see §12).

---

## 2. Decisions already made

| Area | Decision |
|---|---|
| Framework | **Next.js 16** (App Router) + **TypeScript** (strict) |
| Styling | **Plain CSS Modules** (`*.module.css`) + one global `tokens.css` of CSS custom properties. Native CSS nesting, no Sass, no Tailwind, no CSS-in-JS. *(Changed from SCSS 2026-12-08.)* |
| Database | **PostgreSQL** |
| DB toolkit | **Drizzle ORM** + drizzle-kit migrations |
| Auth | **Better Auth**: **email + password** AND **Google OAuth**, both from day one, with its Drizzle adapter. *(Changed from Auth.js v5 on 2026-12-08: Auth.js is now maintained by the Better Auth team, who recommend Better Auth for new projects, and v5 never left beta.)* |
| Repo shape | **One Next.js app**, with the graph logic (`src/core`) and the editor (`src/editor`) in their own folders that a lint rule keeps free of Next.js and server code. They move into workspace packages when the desktop app starts. *(Changed from a monorepo-now plan 2026-12-08.)* |
| Desktop (future) | **Tauri**. Build the web app so it can be wrapped later (see §4). |
| Marketing site (future) | Home, pricing, about and similar pages, added later under a separate route group. Don't build them now. |

### Recommended (not yet confirmed; change if the owner disagrees)

| Area | Recommendation | Why |
|---|---|---|
| Package manager | **pnpm** | Fast, strict; ready for workspaces when the desktop app arrives |
| Client state | **Zustand** + **immer** | Small, fast and easy to add undo/redo to |
| Validation | **Zod** (shared schemas for API + forms) | Same types on client and server |
| Password hashing | Built into Better Auth (scrypt) | No extra native dependency |
| Layout helper | **d3-force** (optional "tidy up" action only) | Users place nodes by hand; auto-layout is opt-in |
| Pan/zoom math | Hand-rolled viewport transform (or `d3-zoom`) | Full control over semantic zoom |
| Local DB in dev | Docker Compose Postgres 16 | One command to start |
| Tests | Vitest (unit), Playwright (e2e) | |
| Lint/format | ESLint (next config) + Prettier | |

---

## 3. Repository layout

```
graphnest/
├── src/
│   ├── app/
│   │   ├── (auth)/             # /login, /signup
│   │   ├── (app)/              # the product, behind auth
│   │   │   ├── projects/                       # project list
│   │   │   └── p/[projectId]/[pageId]/         # the editor
│   │   ├── (marketing)/        # FUTURE: /, /pricing, /about (leave empty for now)
│   │   └── api/                # REST route handlers (see §7)
│   ├── core/                   # PURE TypeScript: graph model, ops, undo/redo,
│   │                           # geometry, semantic zoom rules. No React, no DB, no Next.
│   ├── editor/                 # React editor: canvas, panels, tools. No Next.js imports.
│   ├── data-source/            # The GraphnestDataSource interface + HTTP adapter
│   ├── server/                 # Drizzle schema, queries, Better Auth config (server only)
│   ├── components/             # app-shell UI that may use Next.js
│   ├── styles/                 # tokens.css, globals.css
│   └── proxy.ts                # Next 16's name for middleware: optimistic auth redirect
├── drizzle/                    # generated migrations
├── drizzle.config.ts
├── docker-compose.yml          # postgres:16
└── HANDOFF.md
```

When the desktop app starts, `src/core`, `src/editor` and `src/data-source` move into `packages/` of a pnpm workspace, and the Next.js app moves to `apps/web`.

**Rule:** `src/core`, `src/editor` and `src/data-source` must never import from `next/*`, `src/server`, `src/app` or any server-only module. An ESLint `no-restricted-imports` rule enforces it. That's what makes the Tauri build possible.

---

## 4. Built for Tauri later

Tauri serves **static files** in a webview, so there's no Next.js server inside the desktop app. To keep that path open:

1. **The editor is a client-only React tree** (`src/editor`). In Next.js, mount it from a `'use client'` page. Never fetch data inside React Server Components *for the editor*. The editor gets data only through a data source.
2. **All data goes through one interface**, `GraphnestDataSource` in `src/data-source`:
   ```ts
   export interface GraphnestDataSource {
     listProjects(): Promise<ProjectSummary[]>;
     getProject(id: string): Promise<Project>;
     createProject(input: NewProject): Promise<Project>;
     // pages
     listPages(projectId: string): Promise<PageSummary[]>;
     getPageGraph(pageId: string): Promise<PageGraph>;   // nodes, links, groups, notes, settings
     createPage(projectId: string, input: NewPage): Promise<PageSummary>;
     // graph edits are sent as batched operations (see §8)
     applyOps(pageId: string, ops: GraphOp[], baseVersion: number): Promise<ApplyResult>;
     uploadImage(file: Blob): Promise<{ url: string }>;
     getPreferences(): Promise<UserPreferences>;
     updatePreferences(patch: Partial<UserPreferences>): Promise<UserPreferences>;
   }
   ```
   - **Web:** `HttpDataSource` calls the Next.js `/api/*` routes.
   - **Desktop (later):** either the same `HttpDataSource` pointing at the hosted API, or a `TauriDataSource` that calls Rust commands (`invoke`) backed by local SQLite for offline use. Drizzle supports SQLite, so the schema can be mirrored.
3. **No Next-only APIs inside `src/editor`.** That rules out `next/image`, `next/link`, `next/navigation` and server actions. Navigation is passed in as callbacks (`onOpenPage(pageId)`).
4. **Keyboard shortcuts** are scoped to the editor root element, not `window`, so they don't clash with the native menu later.
5. **Auth on desktop** (later): OAuth via the system browser + deep link back (`graphnest://auth/callback`), then a bearer token for the API. Keep the API accepting **both** cookie sessions (web) and `Authorization: Bearer` tokens (desktop). Better Auth's `bearer` plugin provides the token path; add it when the desktop work starts.

---

## 5. Data model (Postgres via Drizzle)

All ids are `uuid` (`gen_random_uuid()`), all tables have `created_at` / `updated_at` (`timestamptz`). Soft delete via `deleted_at` on projects and pages.

### Auth tables (Better Auth Drizzle adapter)
`user`, `session`, `account`, `verification`, in Better Auth's standard shape, with ids generated as UUIDs (`advanced.database.generateId: "uuid"`). `user` holds `name`, `image`, `email` (unique) and `email_verified`. The email/password hash lives on the `account` row whose `provider_id` is `credential`.

### App tables

```
projects
  id, owner_id → users.id, name, colour (hex), icon_text (e.g. "SE"),
  position (int, for ordering), created_at, updated_at, deleted_at

pages
  id, project_id → projects.id, name, position,
  background jsonb      -- { kind: 'dots'|'grid'|'light'|'dark'|'custom', colour?: '#RRGGBB', spacing?: number, strength?: number, scalesWithZoom?: boolean }
  viewport jsonb        -- { x, y, zoom } last view (per page)
  graph_settings jsonb  -- { directedByDefault: boolean, showWeights: boolean, drift: boolean }
  version int not null default 0   -- bumps on every applied op batch (optimistic concurrency)
  created_at, updated_at, deleted_at

groups
  id, page_id → pages.id, name, colour (hex), position,
  collapsed boolean default false, hidden boolean default false

nodes
  id, page_id → pages.id, group_id → groups.id null,
  label text, sublabel text null,
  shape text check in ('circle','rounded','hexagon','diamond'),
  colour text null            -- null = inherit from group
  size int (radius px, 20–52, default 30),
  image_url text null,        -- uploaded image; else initials are shown
  initials text null,         -- null = derive from label
  x real, y real,
  data jsonb default '{}'     -- free-form custom fields (later: typed properties)

links
  id, page_id, source_id → nodes.id, target_id → nodes.id,
  label text null,
  directed boolean default false,     -- OPTIONAL per link
  weight double precision null,       -- OPTIONAL per link
  style text check in ('solid','dashed','flowing') default 'solid',
  curve real default 0.12             -- bend amount; sign = side

notes
  id, page_id,
  target_type text check in ('node','group','canvas'),
  target_id uuid null,       -- node or group id; null when pinned to canvas
  text text, x real, y real, -- offset from target (or absolute for canvas notes)
  colour text null

user_preferences
  user_id → users.id (pk),
  custom_colours text[] default '{}'  -- max 12, '#RRGGBB'; replaces the design's localStorage
  ui jsonb default '{}'               -- { sidebarOpen, theme, ... }

assets
  id, owner_id, url, mime, bytes, width, height, created_at

page_ops                      -- op log, so a 409 can return the ops a client missed
  page_id → pages.id, version int, ops jsonb, created_at
  primary key (page_id, version)
```

**Indexes:** `nodes(page_id)`, `links(page_id)`, `links(source_id)`, `links(target_id)`, `groups(page_id)`, `notes(page_id)`, `pages(project_id, position)`, `projects(owner_id, position)`.

**Deleting a node** cascades to its links and node-notes (FK `on delete cascade`). **Deleting a group** sets its nodes' `group_id` to null (FK `on delete set null`).

**Optional graph features:** "directed" and "weighted" are **per link**, with page-level defaults in `pages.graph_settings`. A page can mix directed and undirected links. Weights are hidden unless set, or unless `showWeights` is on.

---

## 6. Features for v1 (from the design)

Use the design canvas as the visual reference for every item. Its four boards: **Main** (live editor), **New topic** (empty state), **Node system**, **Backgrounds**.

### 6.1 App shell
- **Three columns:** left sidebar (248px) · canvas · right "Node settings" panel (300px).
- **Collapsible left sidebar:** a toggle button next to the logo. Collapsed it becomes a 64px rail with the logo, the toggle, a "New page" button and one icon per page with its name as a tooltip. Remember the state per user (`user_preferences.ui.sidebarOpen`).
- **Left sidebar (expanded):**
  - Logo + "Graphnest"
  - Search field, `Ctrl/⌘ K` (searches node labels, sublabels and notes on the current page; v1.1: across the project)
  - **Project switcher**: badge + "Project" + name + chevron. It opens a list of the user's projects with page counts, plus "New project".
  - **Pages**: list with page icon, name and node count; current page highlighted; `+` adds a page; double-click renames; drag to reorder; context menu: rename, duplicate, delete.
  - **Groups on this page**: colour dot, name, member count, eye toggle (hides the group's nodes on the canvas).
  - Footer: save status ("Saved · just now" / "Saving…" / "Offline, changes queued").
- **Top bar:** breadcrumb `Project / Page`, stats (`N nodes · N links · N notes`), the tool palette, background swatches + custom colour, and a Share button (a stub in v1).

### 6.2 Canvas
- **Infinite canvas** with pan (drag empty space, or Space + drag), zoom (wheel / pinch / +− buttons, 35% → 120% presets, free zoom between) and zoom-to-fit (`Shift+1`).
- **Semantic zoom** (Node system board):
  - **Detail, ≥70%:** image or initials, label, sublabel, link labels on selection, notes.
  - **Compact, ~40–70%:** shape + image only; name on hover.
  - **Overview, <40%:** colour dots only; group names enlarged; notes hidden.
  - Labels keep their on-screen size until they hide (counter-scale).
- **Group hulls:** rounded dashed outlines around each group's members, tinted with the group colour, with a pill tag for the name. They resize live as nodes move.
- **Minimap** (bottom-right) showing nodes as dots and the viewport rectangle; click/drag to navigate.
- **Zoom control** (bottom-left) with a mode label ("Detail · images & text" / "Overview · colours only").
- **Idle drift:** each node gently floats 6–10px on its own phase (12–30s loops). Can be turned off per page (`graph_settings.drift`), and is always off under `prefers-reduced-motion`.
- **Backgrounds:** dots, grid, light plain, dark plain, custom colour. The UI chrome switches light/dark automatically from the background's brightness (luminance > 0.55 → light theme). The dot spacing scales with zoom.
- **Empty page state** (New topic board): a breathing "+" button, the headline, "Add first node", "Import CSV" and "Paste a list" (the last two can be v1.1).

### 6.3 Tools (top bar toolbar)
| Tool | Shortcut | Behaviour |
|---|---|---|
| Select / move | `V` | Click to select, Shift-click to multi-select, drag-box to select, drag to move, arrow keys nudge |
| Add node | `N` | Click the canvas to drop a node; double-clicking empty canvas also adds one with any tool |
| Connect | `C` | Drag from node to node to create a link; with a node selected, `Tab` adds a connected node |
| Group | `G` | Group the selected nodes into a new group (or add them to an existing one) |
| Note | `T` | Pin a note to the selected node or group, or to the canvas |
| Delete | `Del` / `Backspace` | Deletes the selection |
| Undo / redo | `⌘Z` / `⌘⇧Z` | Full history of graph ops, per page, per session |

### 6.4 Nodes (Node system board)
- **Shapes:** circle (people), rounded square (events, media), hexagon (companies), diamond (money, investors). Any shape can be used for anything.
- **Anatomy:** outer colour ring + glow → inner area (dark, tinted 16% with the node colour; white on light backgrounds) showing an **image** (cover-cropped to the shape) **or initials** → label below → one-line sublabel.
- **Colour:** inherited from the group unless overridden.
- **Selection:** a stronger glow plus a ring that pulses every 2.2s.
- **Appear:** pop-in with a 70ms stagger on page load.

### 6.5 Right panel: Node settings
For the selected node (or "Select a node on the canvas to edit it" when nothing is selected):
- Preview of the node with its label and sublabel
- **Text** (label) and **sublabel** inputs
- **Group** select (including "No group" and "New group…")
- **Colour:** the 8 built-in swatches + the user's **saved custom colours** + a **"+" custom picker**
  - A colour picked with "+" is applied live and saved to `user_preferences.custom_colours` (newest last, deduplicated, max 12). Dragging inside one picker session updates a single entry instead of adding many.
  - "Clear saved" removes them all.
  - Built-in palette: `#A78BFA #2DD4BF #FBBF24 #F472B6 #60A5FA #FB923C #A3E635 #E5E7EB`
- **Shape** picker (4)
- **Image:** upload (png/jpg/webp, ≤ 5 MB, resized server-side to ≤ 512px) or remove (back to initials)
- **Size** slider (20–52)
- **Note beside this node** (textarea → creates/updates a node note)
- **Connected to · N:** list of neighbours with the link label; clicking one selects it
- When a **link** is selected, the panel switches to **Link settings**: label, **directed** toggle (and a "reverse" button), **weight** (number, optional, clearable), style (solid / dashed / flowing).
- When a **group** is selected: name, colour, member list, group note.

### 6.6 Links (Node system board, "Links")
- Curved (quadratic) and tinted by the source node's colour.
- **Highlighted** when either end is selected; the label shows in a pill at the midpoint.
- **Flowing:** particles travel along the link (for money, data or influence).
- **Dashed:** a weak, uncertain or past connection.
- **Directed** links get an arrowhead at the target that stops at the node's edge. Two-way pairs draw as two offset curves.
- **Weight** is shown as a small number badge on the link (when set and `showWeights` is on). Optionally, the stroke width scales with weight.

### 6.7 Notes
- Paper-yellow cards (dark: `#25221A` / border `#4D4532`; light: `#FFF7D6` / `#E3D28C`) joined to their target by a dashed tether.
- A node note uses a solid card border; a group note uses a dashed one.
- Notes drift with their target and hide at overview zoom.

### 6.8 Projects screen (`/projects`)
A simple grid of project cards (name, colour, page count, last edited), "New project", rename and delete. New projects start with one empty page called "Page 1".

---

## 7. API (Next.js route handlers)

REST under `/api`, JSON in and out, Zod-validated, and every handler checks ownership.

```
GET    /api/projects
POST   /api/projects
GET    /api/projects/:projectId
PATCH  /api/projects/:projectId
DELETE /api/projects/:projectId

GET    /api/projects/:projectId/pages
POST   /api/projects/:projectId/pages
PATCH  /api/pages/:pageId            (rename, reorder, background, viewport, graph_settings)
DELETE /api/pages/:pageId
POST   /api/pages/:pageId/duplicate

GET    /api/pages/:pageId/graph      → { page, groups, nodes, links, notes, version }
POST   /api/pages/:pageId/ops        → body { baseVersion, ops: GraphOp[] } → { version } | 409 { version, ops since base }

POST   /api/assets                   (multipart image upload)
GET    /api/me/preferences
PATCH  /api/me/preferences
```

Auth routes are owned by Better Auth at `/api/auth/*`.

Keep handlers thin: they parse the input, check auth, call a function in `src/server`, and return the result. Business rules live in `src/core`.

---

## 8. Editing model: ops, undo and saving

- Every edit is a **`GraphOp`** defined in `src/core`:
  `addNode | updateNode | moveNodes | deleteNodes | addLink | updateLink | deleteLinks | addGroup | updateGroup | deleteGroup | setNodeGroup | addNote | updateNote | deleteNote`
- **Each op has an inverse**, and that gives undo/redo for free.
- The **client applies ops optimistically** to the Zustand store, queues them, and **flushes every ~500ms** (and on blur/unload) to `POST /ops` with `baseVersion`.
- The **server applies the batch in one transaction** and bumps `pages.version`, logging the batch in `page_ops`. On a version mismatch it returns 409 with the newer ops from `page_ops`; the client applies them to its last confirmed graph, replays its pending ops on top and resends (last write wins per field in v1). The server runs ops through the same `src/core` reducer first, so ops that point at something already deleted are dropped rather than failing the batch.
- **Drags** send a single `moveNodes` op on pointer-up, not one per frame.
- Ids are **generated on the client** (`crypto.randomUUID()`) so new nodes don't wait for the server.
- If the browser is offline, keep queuing ops (store the queue in IndexedDB), show "Offline, changes queued" and flush when back online.

---

## 9. Auth

- **Better Auth** with the **Drizzle adapter** and the `nextCookies` plugin. Handler mounted at `src/app/api/auth/[...all]/route.ts`.
- **Methods:**
  - **Google** (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`). The button shows only when these are set.
  - **Email + password** (`emailAndPassword.enabled`). Better Auth hashes passwords itself. Minimum 8 characters, built-in rate limiting on auth routes, and a generic error ("Email or password is incorrect").
- **Sessions:** stored in Postgres (`session` table) behind an http-only cookie. No JWT workaround is needed.
- **Account linking:** Better Auth's default. A Google sign-in links to an existing email/password user only when both Google and the local account report the email as verified. Until email verification ships, that means no automatic linking: the user gets an error rather than a silent merge.
- **Pages:** `/login` and `/signup` (email + password form, "Continue with Google" button), sign-out in a user menu (sidebar footer avatar).
- **`src/proxy.ts`** (Next 16's name for middleware): an optimistic check for the session cookie on `(app)` routes, redirecting to `/login?next=…`. Every route handler still validates the session itself, because the proxy only checks the cookie exists.
- **Later:** email verification, password reset (needs an email provider such as Resend), and bearer tokens for desktop via the `bearer` plugin (§4.5).

---

## 10. Styling system

- **`src/styles/tokens.css`** declares CSS custom properties on `:root` and `[data-theme="light"]`. Components use `var(--…)` only.
- **Dark (default):**
  ```
  --chrome #0D1016  --panel #11151C  --border #232938  --text #E8EAF0  --muted #8E96A8
  --field #0A0D12  --hover #1A1F2A  --accent #8B9BFF  --accent-text #0D1016
  --note #25221A  --note-border #4D4532  --note-text #F2EAD3  --pill #141922
  ```
- **Light:**
  ```
  --chrome #FAF9F6  --panel #FFFFFF  --border #E5E2D9  --text #16181D  --muted #5B6170
  --field #F3F2ED  --hover #ECEAE3  --accent #4752C4  --accent-text #FFFFFF
  --note #FFF7D6  --note-border #E3D28C  --note-text #3A3320  --pill #FFFFFF
  ```
- **Group colours:** Founders `#A78BFA`, Companies `#2DD4BF`, Investors `#FBBF24`, Media & Events `#F472B6`. These are seed/demo values only; the real colours are user data.
- **Fonts:** **Space Grotesk** (headings, logo, initials) and **Inter** (UI), loaded with `next/font` in the app shell. Pass the font-family names to `src/editor` as CSS variables so the editor itself never imports `next/font`.
- **Radii:** 8–12px for controls, 18–20px for panels, 999px for pills.
- **Accessibility:**
  - Real `<button>`/`<input>`/`<label>` elements and `aria-label` on icon buttons.
  - Focus rings must be visible.
  - Contrast ≥ 4.5:1 for text.
  - Canvas nodes are keyboard reachable: Tab cycles nodes, Enter selects.
  - Respect `prefers-reduced-motion` (no drift, pulse or pop).

---

## 11. Rendering approach

- **v1:** links, hulls and tethers in **SVG**; nodes, labels and notes as **absolutely-positioned DOM**. Everything sits inside one transformed "world" layer (`translate(x,y) scale(z)`). This is exactly how the design prototype works, and it's fine up to roughly 500 nodes per page.
- **Drift** comes from one `requestAnimationFrame` loop writing `transform` per node, not React re-renders every frame. Keep drift offsets out of the store, since they're purely visual.
- **Hit-testing:** DOM events for nodes; for links, a wider invisible SVG stroke.
- **Keep the renderer behind an interface** (`CanvasRenderer`) so it can be swapped for a Canvas2D/WebGL (Pixi) renderer later, for big graphs, without touching the store or the panels.

---

## 12. Out of scope for v1 (roadmap)

1. **Marketing site:** `/`, `/pricing`, `/about`, `/changelog` and similar pages in the `(marketing)` route group, sharing the tokens but with their own layout.
2. **Tauri desktop app** (`apps/desktop`): move `src/core`, `src/editor` and `src/data-source` into workspace packages, static-export the editor, add `TauriDataSource`, native menus, file open/save (`.graphnest` JSON) and an offline SQLite cache.
3. **Sharing and collaboration:** share links (view/comment/edit), then real-time multiplayer (CRDT, e.g. Yjs).
4. **Import/export:** CSV, paste a list, JSON, PNG/SVG/PDF export.
5. **Cross-page links:** the same node referenced on several pages.
6. **Auto-layout options:** force, hierarchical, radial.
7. **Typed node properties and filters:** e.g. "show investors with weight > 5".
8. **Graph algorithms** (fits the weights and directions): shortest path, degree/centrality highlighting.
9. **Templates:** family tree, org chart, character web.

---

## 13. Build order (milestones)

1. **Scaffold:** Next.js app, CSS tokens, ESLint (with the import-boundary rule), Vitest, Docker Postgres, Drizzle config.
2. **DB + auth:** schema + first migration, Better Auth (Google + email/password), login/signup pages, `proxy.ts`, seed script (the "Startup ecosystem" demo project with 4 pages).
3. **Core package:** types, `GraphOp` + inverses, reducer, undo/redo, geometry (curves, hulls, arrowheads), semantic-zoom rules, all with unit tests.
4. **Editor read-only:** load a page graph via `HttpDataSource`, render nodes/links/groups/notes, pan/zoom, semantic zoom, minimap, backgrounds, drift.
5. **Editing:** the tools, the Node/Link/Group settings panels, custom colours, the op queue + save, undo/redo, keyboard shortcuts.
6. **Shell:** projects screen, project switcher, pages (add/rename/reorder/delete/duplicate), collapsible sidebar, "Groups on this page", search.
7. **Images:** upload, resize, show in nodes.
8. **Polish:** empty states, loading/error states, accessibility pass, reduced motion, Playwright smoke tests.

### Definition of done for v1
- [ ] Sign up with email/password **and** with Google; sign out; protected routes redirect.
- [ ] Create a project → it opens on "Page 1" with the empty state.
- [ ] Add nodes, connect them, group them, add notes. Everything persists across a reload.
- [ ] Links can be undirected or directed, with an optional weight, per link.
- [ ] Pages: add, switch, rename, reorder and delete; each page keeps its own graph, background and viewport.
- [ ] Collapsible sidebar, with its state remembered.
- [ ] Custom node colours saved to the account and shown in the palette on another device.
- [ ] Semantic zoom works at the three levels; drift is off under reduced motion.
- [ ] Undo/redo covers every edit.
- [ ] No `next/*` or server imports inside `src/core`, `src/editor` or `src/data-source` (enforced by the ESLint rule).

---

## 14. Environment

```
DATABASE_URL=postgres://graphnest:graphnest@localhost:5432/graphnest
BETTER_AUTH_SECRET=     # openssl rand -base64 32
BETTER_AUTH_URL=http://localhost:3000
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
UPLOAD_DIR=./uploads    # v1 local disk; later S3-compatible storage (e.g. Cloudflare R2)
```

Google OAuth redirect URI for dev: `http://localhost:3000/api/auth/callback/google`.

---

## 15. Notes for the implementer

- **Check package versions when you start.** Next.js, Better Auth and Drizzle all move fast; use their current docs, not this file's memory of them.
- **The design canvas is a prototype, not production code.** Copy its look and behaviour, not its code. Its demo data (Maya Chen, Orbit Labs and so on) is fictional, so use it only for the seed script.
- **Keep `src/core` free of side effects** so the same logic runs in the browser, on the server (op validation) and in Tauri.
- **If something here conflicts with what the owner says later, the owner wins.** Update this file when decisions change.
