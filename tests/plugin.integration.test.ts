import { beforeEach, describe, expect, it } from "vitest";
import BasesPropertyScopePlugin from "../src/main";
import { TFile, TFolder } from "./obsidian-mock";

function makeFile(path: string, frontmatter: Record<string, unknown>): TFile & { frontmatter: Record<string, unknown> } {
  const file = new TFile(path) as TFile & { frontmatter: Record<string, unknown> };
  file.frontmatter = frontmatter;
  return file;
}

describe("BasesPropertyScopePlugin integration", () => {
  beforeEach(() => {
    // The plugin references document/window in the Obsidian runtime.
    (globalThis as any).window = {
      setTimeout: (callback: () => void, delay?: number) => setTimeout(callback, delay),
      clearTimeout: (timer: ReturnType<typeof setTimeout>) => clearTimeout(timer),
    };
    const documentMock = {
      querySelector: () => null,
      activeElement: null,
    };
    (globalThis as any).document = documentMock;
    (globalThis as any).activeDocument = documentMock;
  });

  it("returns only properties from the active base's folder when the property menu is open", async () => {
    const baseFile = new TFile("Games/GameA/Characters.base");
    const zzzFile = makeFile("Games/GameA/Characters/Alice.md", {
      element: "Ice",
      role: "Attacker",
      updated: "2026-12-04",
    });
    const genshinFile = makeFile("Games/GameB/Characters/Bob.md", {
      element: "Fire",
      organization: "Example Org",
      system: "Example System",
    });

    const allProperties = {
      element: { name: "element", widget: "text" },
      role: { name: "role", widget: "text" },
      updated: { name: "updated", widget: "date" },
      organization: { name: "organization", widget: "text" },
      system: { name: "system", widget: "text" },
      path: { name: "path", widget: "text" },
    };

    const app = {
      workspace: {
        activeLeaf: {
          view: {
            getViewType: () => "bases",
            controller: {
              currentFile: baseFile,
              results: new Map([[zzzFile, {}]]),
              relevantProperties: new Set(["element", "role", "updated"]),
              getProperties: () => ["file.name", "note.element", "note.role", "note.updated"],
            },
          },
        },
        on: () => ({}),
        onLayoutReady: (callback: () => void) => callback(),
        getActiveFile: () => baseFile,
      },
      metadataTypeManager: {
        getAllProperties: () => allProperties,
      },
      metadataCache: {
        on: () => ({}),
        getFileCache: (file: any) => ({ frontmatter: file.frontmatter }),
      },
      vault: {
        getAbstractFileByPath: () => null,
        cachedRead: async () =>
          JSON.stringify({
            filters: { and: ['file.inFolder("Games/GameA/Characters")'] },
            views: [{ order: ["element", "role", "updated"] }],
          }),
        getMarkdownFiles: () => [zzzFile, genshinFile],
        on: () => ({}),
      },
    } as any;
    app.workspace.getMostRecentLeaf = () => app.workspace.activeLeaf;

    const plugin = new BasesPropertyScopePlugin(app, {} as any);
    await plugin.onload();
    await (plugin as any).refreshActiveBase();
    (plugin as any).menuActiveUntil = Date.now() + 10_000;

    const result = app.metadataTypeManager.getAllProperties() as Record<string, { name: string }>;
    expect(Object.keys(result).sort()).toEqual(["updated", "element", "role"].sort());
    expect(result["organization"]).toBeUndefined();
    expect(result["path"]).toBeUndefined();

    plugin.onunload();
  });

  it("uses folder fallback when the view result set is empty", async () => {
    const baseFile = new TFile("Games/GameA/Characters.base");
    const zzzFile = makeFile("Games/GameA/Characters/Alice.md", {
      element: "Ice",
      level: 60,
    });

    const app = {
      workspace: {
        activeLeaf: {
          view: {
            getViewType: () => "bases",
            controller: {
              currentFile: baseFile,
              results: new Map(),
              relevantProperties: new Set(),
              getProperties: () => [],
            },
          },
        },
        on: () => ({}),
        onLayoutReady: (callback: () => void) => callback(),
        getActiveFile: () => baseFile,
      },
      metadataTypeManager: {
        getAllProperties: () => ({
          element: { name: "element", widget: "text" },
          level: { name: "level", widget: "number" },
          organization: { name: "organization", widget: "text" },
        }),
      },
      metadataCache: {
        on: () => ({}),
        getFileCache: (file: any) => ({ frontmatter: file.frontmatter }),
      },
      vault: {
        getAbstractFileByPath: () => null,
        cachedRead: async () =>
          JSON.stringify({ filters: { and: ['file.inFolder("Games/GameA/Characters")'] } }),
        getMarkdownFiles: () => [zzzFile],
        on: () => ({}),
      },
    } as any;
    app.workspace.getMostRecentLeaf = () => app.workspace.activeLeaf;

    const folder = new TFolder("Games/GameA/Characters", [zzzFile]);
    app.vault.getAbstractFileByPath = (path: string) => (path === folder.path ? folder : null);

    const plugin = new BasesPropertyScopePlugin(app, {} as any);
    await plugin.onload();
    await (plugin as any).refreshActiveBase();
    (plugin as any).menuActiveUntil = Date.now() + 10_000;

    const result = app.metadataTypeManager.getAllProperties() as Record<string, unknown>;
    expect(Object.keys(result).sort()).toEqual(["element", "level"].sort());
    expect(result["organization"]).toBeUndefined();

    plugin.onunload();
  });

  it("respects excluded property names", async () => {
    const baseFile = new TFile("Games/GameA/Characters.base");
    const zzzFile = makeFile("Games/GameA/Characters/Alice.md", { element: "Ice", tags: ["game/example"] });

    const app = {
      workspace: {
        activeLeaf: {
          view: {
            getViewType: () => "bases",
            controller: {
              currentFile: baseFile,
              results: new Map([[zzzFile, {}]]),
              relevantProperties: new Set(["element", "tags"]),
              getProperties: () => ["note.element", "note.tags"],
            },
          },
        },
        on: () => ({}),
        onLayoutReady: (callback: () => void) => callback(),
        getActiveFile: () => baseFile,
      },
      metadataTypeManager: {
        getAllProperties: () => ({
          element: { name: "element", widget: "text" },
          tags: { name: "tags", widget: "tags" },
        }),
      },
      metadataCache: {
        on: () => ({}),
        getFileCache: (file: any) => ({ frontmatter: file.frontmatter }),
      },
      vault: {
        getAbstractFileByPath: () => null,
        cachedRead: async () => JSON.stringify({ filters: { and: ['file.inFolder("Games/GameA/Characters")'] } }),
        getMarkdownFiles: () => [zzzFile],
        on: () => ({}),
      },
    } as any;
    app.workspace.getMostRecentLeaf = () => app.workspace.activeLeaf;

    const plugin = new BasesPropertyScopePlugin(app, {} as any);
    await plugin.onload();
    plugin.settings.excludedProperties = ["tags"];
    await (plugin as any).refreshActiveBase();
    (plugin as any).menuActiveUntil = Date.now() + 10_000;

    const result = app.metadataTypeManager.getAllProperties() as Record<string, unknown>;
    expect(Object.keys(result)).toEqual(["element"]);

    plugin.onunload();
  });

  it("does not fall back to the full vault list when exclusions remove every scoped property", async () => {
    const baseFile = new TFile("Games/GameA/Characters.base");
    const zzzFile = makeFile("Games/GameA/Characters/Alice.md", { tags: ["game/example"] });

    const app = {
      workspace: {
        activeLeaf: {
          view: {
            getViewType: () => "bases",
            controller: {
              currentFile: baseFile,
              results: new Map([[zzzFile, {}]]),
              relevantProperties: new Set(["tags"]),
              getProperties: () => ["note.tags"],
            },
          },
        },
        on: () => ({}),
        onLayoutReady: (callback: () => void) => callback(),
        getActiveFile: () => baseFile,
      },
      metadataTypeManager: {
        getAllProperties: () => ({
          tags: { name: "tags", widget: "tags" },
          organization: { name: "organization", widget: "text" },
        }),
      },
      metadataCache: {
        on: () => ({}),
        getFileCache: (file: any) => ({ frontmatter: file.frontmatter }),
      },
      vault: {
        getAbstractFileByPath: () => null,
        cachedRead: async () => JSON.stringify({ filters: { and: ['file.inFolder("Games/GameA/Characters")'] } }),
        getMarkdownFiles: () => [zzzFile],
        on: () => ({}),
      },
    } as any;
    app.workspace.getMostRecentLeaf = () => app.workspace.activeLeaf;

    const plugin = new BasesPropertyScopePlugin(app, {} as any);
    await plugin.onload();
    plugin.settings.excludedProperties = ["note.tags"];
    await (plugin as any).refreshActiveBase();
    (plugin as any).menuActiveUntil = Date.now() + 10_000;

    const result = app.metadataTypeManager.getAllProperties() as Record<string, unknown>;
    expect(Object.keys(result)).toEqual([]);

    plugin.onunload();
  });
});
