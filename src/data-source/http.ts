import type { GraphnestDataSource } from "./types";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit = {}, okStatuses: number[] = []): Promise<T> {
  const res = await fetch(`${location.origin}/api${path}`, {
    ...init,
    credentials: "include",
    headers: init.body && !(init.body instanceof FormData) ? { "content-type": "application/json", ...init.headers } : init.headers,
  });
  if (!res.ok && !okStatuses.includes(res.status)) {
    const body = await res.json().catch(() => ({}));
    throw new HttpError(res.status, body.error ?? res.statusText);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

const send = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

/** Talks to the Next.js /api routes. The desktop app can swap in another GraphnestDataSource. */
export const httpDataSource: GraphnestDataSource = {
  listProjects: () => call("/projects"),
  getProject: (id) => call(`/projects/${id}`),
  createProject: (input) => call("/projects", send("POST", input)),
  updateProject: (id, patch) => call(`/projects/${id}`, send("PATCH", patch)),
  deleteProject: (id) => call(`/projects/${id}`, send("DELETE")),
  createPage: (projectId, input) => call(`/projects/${projectId}/pages`, send("POST", input)),
  updatePage: (pageId, patch) => call(`/pages/${pageId}`, send("PATCH", patch)),
  deletePage: (pageId) => call(`/pages/${pageId}`, send("DELETE")),
  duplicatePage: (pageId) => call(`/pages/${pageId}/duplicate`, send("POST")),
  getPageGraph: (pageId) => call(`/pages/${pageId}/graph`),
  applyOps: (pageId, ops, baseVersion) => call(`/pages/${pageId}/ops`, send("POST", { baseVersion, ops }), [409]),
  uploadImage: (file) => {
    const form = new FormData();
    form.append("file", file);
    return call("/assets", { method: "POST", body: form });
  },
  getPreferences: () => call("/me/preferences"),
  updatePreferences: (patch) => call("/me/preferences", send("PATCH", patch)),
};
