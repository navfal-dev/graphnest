import type { GraphOp } from "@/core/ops";
import type { Background, Graph, GraphSettings, Viewport } from "@/core/types";

export interface PageSummary {
  id: string;
  name: string;
  position: number;
  nodeCount: number;
}

export interface ProjectSummary {
  id: string;
  name: string;
  colour: string;
  iconText: string;
  pageCount: number;
  updatedAt: string;
}

export interface Project extends ProjectSummary {
  pages: PageSummary[];
}

export interface NewProject {
  name: string;
  colour?: string;
}

export interface PageInfo {
  id: string;
  projectId: string;
  name: string;
  background: Background;
  viewport: Viewport;
  graphSettings: GraphSettings;
}

export interface PageGraph {
  page: PageInfo;
  graph: Graph;
  version: number;
}

export type PagePatch = Partial<Pick<PageInfo, "name" | "background" | "viewport" | "graphSettings">> & { position?: number };

export type ApplyResult =
  | { ok: true; version: number }
  /** Someone else saved first: take `graph` (the page as it is now), replay your ops on it, and resend. */
  | { ok: false; version: number; graph: Graph };

export interface UserPreferences {
  customColours: string[];
  ui: { sidebarOpen?: boolean; starAsked?: boolean };
}

export interface GraphnestDataSource {
  listProjects(): Promise<ProjectSummary[]>;
  getProject(id: string): Promise<Project>;
  createProject(input: NewProject): Promise<Project>;
  updateProject(id: string, patch: Partial<NewProject>): Promise<void>;
  deleteProject(id: string): Promise<void>;
  createPage(projectId: string, input: { name: string }): Promise<PageSummary>;
  updatePage(pageId: string, patch: PagePatch): Promise<void>;
  deletePage(pageId: string): Promise<void>;
  duplicatePage(pageId: string): Promise<PageSummary>;
  getPageGraph(pageId: string): Promise<PageGraph>;
  applyOps(pageId: string, ops: GraphOp[], baseVersion: number): Promise<ApplyResult>;
  uploadImage(file: Blob): Promise<{ url: string }>;
  getPreferences(): Promise<UserPreferences>;
  updatePreferences(patch: Partial<UserPreferences>): Promise<UserPreferences>;
}
