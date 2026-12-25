import { copyOps } from "@/core/copy";
import type { GraphnestDataSource } from "./types";

/**
 * Moves a project to another data source and returns its new id: the trial's map to an account. The original is deleted only after
 * every page is saved. If something fails, the half-made copy is deleted and the original stays, so it can be tried again.
 */
export async function moveProject(from: GraphnestDataSource, to: GraphnestDataSource, projectId: string): Promise<string> {
  const project = await from.getProject(projectId);
  const made = await to.createProject({ name: project.name, colour: project.colour });
  try {
    for (const [i, { id }] of project.pages.entries()) {
      const { page, graph } = await from.getPageGraph(id);
      const target = i === 0 ? made.pages[0].id : (await to.createPage(made.id, { name: page.name })).id;
      await to.updatePage(target, { name: page.name, background: page.background, viewport: page.viewport, graphSettings: page.graphSettings });
      const ops = copyOps(graph);
      for (let n = 0, version = 0; n < ops.length; n += 500) {
        const r = await to.applyOps(target, ops.slice(n, n + 500), version);
        if (!r.ok) throw new Error("The copy was edited while it was being made.");
        version = r.version;
      }
    }
  } catch (e) {
    await to.deleteProject(made.id).catch(() => {});
    throw e;
  }
  await from.deleteProject(projectId);
  return made.id;
}
