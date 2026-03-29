import type { Agent, Project, Issue } from '../api/paperclip.js';

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

const TTL_MS = 30_000;

class AutocompleteCache {
  private agents: CacheEntry<Agent[]> | null = null;
  private projects: CacheEntry<Project[]> | null = null;

  private isStale<T>(entry: CacheEntry<T> | null): boolean {
    if (!entry) return true;
    return Date.now() - entry.fetchedAt > TTL_MS;
  }

  setAgents(agents: Agent[]): void {
    this.agents = { data: agents, fetchedAt: Date.now() };
  }

  getAgents(): Agent[] | null {
    return this.isStale(this.agents) ? null : this.agents!.data;
  }

  setProjects(projects: Project[]): void {
    this.projects = { data: projects, fetchedAt: Date.now() };
  }

  getProjects(): Project[] | null {
    return this.isStale(this.projects) ? null : this.projects!.data;
  }

  invalidate(): void {
    this.agents = null;
    this.projects = null;
  }
}

export const cache = new AutocompleteCache();

/** Filter a list by a query string (prefix match on name/title/identifier) */
export function fuzzyFilter<T extends { name?: string; title?: string; identifier?: string }>(
  items: T[],
  query: string
): T[] {
  const q = query.toLowerCase();
  return items.filter((item) => {
    const name = (item.name ?? item.title ?? item.identifier ?? '').toLowerCase();
    return name.includes(q);
  });
}
