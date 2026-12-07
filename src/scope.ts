import type { BaseConfig } from "./types";

export const IGNORED_FRONTMATTER_KEYS = new Set(["position"]);

/** Normalize a vault path so folder comparisons are stable on every platform. */
export function normalizeVaultPath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
}

/** True when `filePath` is inside `folder` (or is the folder itself). */
export function isPathInFolder(filePath: string, folder: string): boolean {
  const file = normalizeVaultPath(filePath);
  const root = normalizeVaultPath(folder);
  if (root === "") return true;
  return file === root || file.startsWith(`${root}/`);
}

/**
 * Recursively collect `file.inFolder("...")` arguments from a parsed Base
 * `filters` value. Supports strings, arrays and nested and/or/not objects.
 * Branches under `not` (and `!file.inFolder(...)` expressions) are excluded
 * folders, so they must not contribute to the whitelist.
 */
export function collectFolderFilters(filters: unknown): string[] {
  const folders = new Set<string>();
  const seen = new Set<unknown>();

  const visit = (value: unknown): void => {
    if (value == null) return;
    if (typeof value === "string") {
      const pattern = /file\.inFolder\(\s*["']([^"']+)["']\s*\)/g;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(value)) !== null) {
        const before = value.slice(0, match.index).trimEnd();
        if (before.endsWith("!") || /\bnot\s*$/.test(before)) continue;
        if (match[1]) folders.add(normalizeVaultPath(match[1]));
      }
      return;
    }
    if (typeof value !== "object") return;
    if (seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (key.toLowerCase() === "not") continue;
      visit(child);
    }
  };

  visit(filters);
  return Array.from(folders);
}

/** Collect folder filters from both the Base-level and view-level filters. */
export function collectBaseFolderFilters(config: BaseConfig | null | undefined): string[] {
  if (!config) return [];
  const filters: unknown[] = [];
  if (config.filters !== undefined) filters.push(config.filters);
  for (const view of config.views ?? []) {
    // The runtime view object carries its query (and therefore its filters)
    // under `view.query`; the YAML shape carries them under `view.filters`.
    filters.push(view.filters);
    filters.push((view as { query?: { filters?: unknown } }).query?.filters);
  }
  return collectFolderFilters(filters);
}

/**
 * Turn a Bases property id into a plain note property name. File properties
 * and formula properties are not part of `metadataTypeManager`.
 */
export function stripPropertyPrefix(id: string): string | null {
  const value = id.trim();
  if (!value) return null;
  if (value.toLowerCase().startsWith("note.")) return value.slice(5);
  const lower = value.toLowerCase();
  if (lower === "file" || lower.startsWith("file.")) return null;
  if (lower.startsWith("formula.")) return null;
  return value;
}

/** Property names explicitly referenced by a Base's view/property config. */
export function collectConfigPropertyNames(config: BaseConfig | null | undefined): string[] {
  if (!config) return [];
  const names = new Set<string>();

  for (const key of Object.keys(config.properties ?? {})) {
    const name = stripPropertyPrefix(key);
    if (name) names.add(name);
  }

  for (const view of config.views ?? []) {
    for (const id of view.order ?? []) {
      const name = stripPropertyPrefix(String(id));
      if (name) names.add(name);
    }
    for (const sort of view.sort ?? []) {
      const name = stripPropertyPrefix(String(sort?.property ?? ""));
      if (name) names.add(name);
    }
    if (view.groupBy && typeof view.groupBy === "object") {
      const name = stripPropertyPrefix(String(view.groupBy.property ?? ""));
      if (name) names.add(name);
    }
  }

  return Array.from(names);
}

/** Frontmatter keys that are real user properties (not Obsidian's `position`). */
export function collectFrontmatterKeys(frontmatter: Record<string, unknown> | null | undefined): string[] {
  if (!frontmatter || typeof frontmatter !== "object") return [];
  return Object.keys(frontmatter).filter((key) => !IGNORED_FRONTMATTER_KEYS.has(key.toLowerCase()));
}

/**
 * Return a copy of `allProperties` containing only allowed note properties.
 * Keys and values are compared case-insensitively, matching Obsidian's
 * property-name semantics.
 */
export function filterPropertyMap<T>(
  allProperties: Record<string, T>,
  allowed: Set<string>,
): Record<string, T> {
  const result: Record<string, T> = {};
  for (const [key, value] of Object.entries(allProperties)) {
    const rawName = (value as { name?: unknown } | null)?.name;
    const name = typeof rawName === "string" ? rawName.toLowerCase() : key.toLowerCase();
    if (allowed.has(key.toLowerCase()) || allowed.has(name)) {
      result[key] = value;
    }
  }
  return result;
}
