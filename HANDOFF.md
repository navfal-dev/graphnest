# Graphnest: design and decisions

What Graphnest is, how it is built and why. `README.md` says how to run it.

## 1. What it is

A canvas app for mapping **things and how they connect**: people, companies, characters, ideas. You place **nodes**, join them with
**links**, cluster them into **groups** and pin **notes** to them. The look is calm: a dark canvas, coloured nodes, room to think.

```
Account
└── Project            e.g. "Startup ecosystem"
    └── Page           e.g. "Overview", "Money trail"
        ├── Groups
        ├── Nodes
        ├── Links
        └── Notes
```

Each page is its **own canvas**, with its own graph, background and view.

## 2. Decisions

| Area | Decision |
|---|---|
| Framework | Next.js 16 (App Router), TypeScript (strict) |
| Styling | CSS Modules and one `tokens.css` of custom properties. No Sass, Tailwind or CSS-in-JS |
| Database | PostgreSQL, with Drizzle ORM and drizzle-kit migrations |
| Sign-in | Better Auth: email and password, and Google |
| Client state | Zustand |
| Validation | Zod, shared by the client and the server |
| Pan and zoom | Our own viewport maths, for full control over zoom levels |
| Tests | Vitest |
| Desktop app (planned) | Tauri, see §4 |

## 3. Repository layout

```
src/
├── app/            # routes: website at /, app at /app, trial at /try, API at /api
├── core/           # pure TypeScript: graph model, ops, geometry, zoom rules
├── editor/         # the React editor: canvas, panels, tools
├── data-source/    # the GraphnestDataSource interface, its HTTP version and its browser-only version
├── server/         # Drizzle schema, queries, Better Auth (server only)
├── components/     # interface parts that may use Next.js
├── styles/         # tokens.css, globals.css
└── proxy.ts        # sends signed-out visitors to the sign-in page
drizzle/            # generated migrations
```

**Rule:** `src/core`, `src/editor` and `src/data-source` never import Next.js or server code. ESLint enforces it. That is what keeps the
desktop app possible.

## 4. Built for a desktop app later

Tauri serves static files, so there is no Next.js server inside a desktop app. To keep that path open:

1. The editor is a client-only React tree, and gets its data only through a data source.
2. All data goes through one interface, `GraphnestDataSource`. The web app uses the HTTP version and the trial uses one that keeps
   everything in the browser. A desktop version would call Rust and a local database.
3. Navigation is passed in (`src/editor/nav.tsx`), so `next/link` and `next/navigation` stay out of the editor.

## 5. Data model

The full definition is `src/server/schema.ts`. In short:

| Table | Holds |
|---|---|
| `projects` | owner, name, colour, badge text, position |
| `pages` | project, name, position, background, view, graph settings, and a `version` that goes up with every save |
| `groups` | page, name, colour, position, hidden |
| `nodes` | page, group, label, sublabel, shape, colour (empty means the group's), size, picture, position on the canvas |
| `links` | page, both ends, label, directed, weight, style, curve |
| `notes` | page, what it is pinned to (a node, a group or the canvas), text, position |
| `user_preferences` | saved custom colours, whether the sidebar is open |
| `assets` | owner and size of each uploaded picture |

- Deleting is permanent and cascades: a node takes its links and notes with it. Deleting a group keeps its nodes.
- Direction and weight are set **per link**, so one page can mix both kinds.

## 6. The editor

- **Layout:** sidebar (projects, pages, groups on this page), canvas, and a settings panel for whatever is selected. On narrow screens the
  sidebar becomes a menu.
- **Zoom levels:** detail from 70% (pictures, names, notes), compact from 40% to 70%, and colours only below 40%.
- **Shapes:** circle, rounded square, hexagon, diamond. Any shape can mean anything.
- **Links:** solid, dashed (weak or past) or flowing (money, data, influence). Directed links get an arrowhead that stops at the node's edge.
- **Groups** never overlap: when one grows, the others move out of the way in the same undo step.
- **Backgrounds:** dots, grid, light, dark or a colour of your own. The panels turn light or dark to match.
- **Drift:** nodes can float gently. It is a page setting, off by default, and always off for people who ask for reduced motion.
- **Pictures:** PNG, JPG or WebP up to 4 MB, stored as a small square WebP.

| Key | Does |
|---|---|
| `V` `N` `C` | Select, add node, connect |
| `G` / `T` | Group the selection, add a note |
| `Tab` | Add a node connected to the selected one |
| Double-click | Add a node |
| Drag, or scroll | Pan |
| `Shift`+drag | Box select |
| `Ctrl`/`⌘`+scroll, or pinch | Zoom |
| `Shift+1` | Zoom to fit |
| `Ctrl`/`⌘`+`Z`, with `Shift` to redo | Undo |
| `Ctrl`/`⌘`+`K` | Search this page |

## 7. API

JSON over `/api`. Every handler validates its input with Zod and checks that the signed-in person owns what they ask for.

```
GET, POST           /api/projects
GET, PATCH, DELETE  /api/projects/:projectId
GET, POST           /api/projects/:projectId/pages
PATCH, DELETE       /api/pages/:pageId
POST                /api/pages/:pageId/duplicate
GET                 /api/pages/:pageId/graph
POST                /api/pages/:pageId/ops
POST                /api/assets
GET                 /api/assets/:assetId
GET, PATCH          /api/me/preferences
```

Better Auth owns `/api/auth/*`.

## 8. Editing, undo and saving

- Every edit is a list of **ops** (`src/core/ops.ts`). Applying ops also returns their inverse, which is what undo applies.
- The browser applies ops at once, queues them in localStorage and saves about every 500 ms, naming the version it started from.
- The server applies a batch in one transaction, using the same code, and raises the page's version. If someone saved first it answers 409
  with the page as it is now; the browser puts its unsaved ops on top and sends them again.
- A drag is one op, sent when you let go. Ids are made in the browser, so nothing waits for the server.

## 9. Sign-in

- Email and password, and Google when its two settings are there. Emailed links need an email provider, see the README.
- Sessions are kept in the database behind an http-only cookie.
- `src/proxy.ts` only checks that a cookie exists. Every route handler checks the session itself.

## 10. Style

- Components use the custom properties in `src/styles/tokens.css`, never raw colours. It has a dark set and a light set.
- **Fonts:** Funnel Display for headings, Inter for everything else.
- **Accessibility:** real buttons, inputs and labels, visible focus, text contrast of at least 4.5:1, and no motion for people who ask for
  less.

## 11. Rendering

- Links and group outlines are SVG; nodes, names and notes are HTML. All of it sits in one layer that is moved and scaled as a whole.
- Positions are written straight to the elements, not through React: once after a change, or every frame while nodes drift.
- This is comfortable up to roughly 500 nodes on a page. Much bigger graphs would need a canvas or WebGL renderer.

## 12. Planned next

1. **Desktop app** for Windows, macOS and Linux, with files you open and save.
2. **Import and export:** CSV, JSON and pasted lists in; PNG, SVG and PDF out.
3. **One node on several pages.**
4. **Auto-layout:** force, hierarchical and radial.
5. **Templates:** family tree, org chart, character web and more.
