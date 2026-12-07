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
    (globalThis as any).document = {
      querySelector: () => null,
      activeElement: null,
    };
  });

  it("returns only properties from the active base's folder when the property menu is open", async () => {
    const baseFile = new TFile("300-game/绝区零/绝区零人物筛选.base");
    const zzzFile = makeFile("300-game/绝区零/人物/艾莲.md", {
      属性: "冰",
      特性: "强攻",
      updated: "2026-12-04",
    });
    const genshinFile = makeFile("300-game/原神/人物/胡桃.md", {
      元素: "火",
      组织: "往生堂",
      体系: "蒸发",
    });

    const allProperties = {
      属性: { name: "属性", widget: "text" },
      特性: { name: "特性", widget: "text" },
      updated: { name: "updated", widget: "date" },
      组织: { name: "组织", widget: "text" },
      体系: { name: "体系", widget: "text" },
      命途: { name: "命途", widget: "text" },
    };

    const app = {
      workspace: {
        activeLeaf: {
          view: {
            getViewType: () => "bases",
            controller: {
              currentFile: baseFile,
              results: new Map([[zzzFile, {}]]),
              relevantProperties: new Set(["属性", "特性", "updated"]),
              getProperties: () => ["file.name", "note.属性", "note.特性", "note.updated"],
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
            filters: { and: ['file.inFolder("300-game/绝区零/人物")'] },
            views: [{ order: ["属性", "特性", "updated"] }],
          }),
        getMarkdownFiles: () => [zzzFile, genshinFile],
        on: () => ({}),
      },
    } as any;

    const plugin = new BasesPropertyScopePlugin(app, {} as any);
    await plugin.onload();
    await (plugin as any).refreshActiveBase();
    (plugin as any).menuActiveUntil = Date.now() + 10_000;

    const result = app.metadataTypeManager.getAllProperties() as Record<string, { name: string }>;
    expect(Object.keys(result).sort()).toEqual(["updated", "属性", "特性"].sort());
    expect(result["组织"]).toBeUndefined();
    expect(result["命途"]).toBeUndefined();

    plugin.onunload();
  });

  it("uses folder fallback when the view result set is empty", async () => {
    const baseFile = new TFile("300-game/绝区零/绝区零人物筛选.base");
    const zzzFile = makeFile("300-game/绝区零/人物/艾莲.md", {
      属性: "冰",
      等级: 60,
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
          属性: { name: "属性", widget: "text" },
          等级: { name: "等级", widget: "number" },
          组织: { name: "组织", widget: "text" },
        }),
      },
      metadataCache: {
        on: () => ({}),
        getFileCache: (file: any) => ({ frontmatter: file.frontmatter }),
      },
      vault: {
        getAbstractFileByPath: () => null,
        cachedRead: async () =>
          JSON.stringify({ filters: { and: ['file.inFolder("300-game/绝区零/人物")'] } }),
        getMarkdownFiles: () => [zzzFile],
        on: () => ({}),
      },
    } as any;

    const folder = new TFolder("300-game/绝区零/人物", [zzzFile]);
    app.vault.getAbstractFileByPath = (path: string) => (path === folder.path ? folder : null);

    const plugin = new BasesPropertyScopePlugin(app, {} as any);
    await plugin.onload();
    await (plugin as any).refreshActiveBase();
    (plugin as any).menuActiveUntil = Date.now() + 10_000;

    const result = app.metadataTypeManager.getAllProperties() as Record<string, unknown>;
    expect(Object.keys(result).sort()).toEqual(["属性", "等级"].sort());
    expect(result["组织"]).toBeUndefined();

    plugin.onunload();
  });

  it("respects excluded property names", async () => {
    const baseFile = new TFile("300-game/绝区零/绝区零人物筛选.base");
    const zzzFile = makeFile("300-game/绝区零/人物/艾莲.md", { 属性: "冰", tags: ["game/绝区零"] });

    const app = {
      workspace: {
        activeLeaf: {
          view: {
            getViewType: () => "bases",
            controller: {
              currentFile: baseFile,
              results: new Map([[zzzFile, {}]]),
              relevantProperties: new Set(["属性", "tags"]),
              getProperties: () => ["note.属性", "note.tags"],
            },
          },
        },
        on: () => ({}),
        onLayoutReady: (callback: () => void) => callback(),
        getActiveFile: () => baseFile,
      },
      metadataTypeManager: {
        getAllProperties: () => ({
          属性: { name: "属性", widget: "text" },
          tags: { name: "tags", widget: "tags" },
        }),
      },
      metadataCache: {
        on: () => ({}),
        getFileCache: (file: any) => ({ frontmatter: file.frontmatter }),
      },
      vault: {
        getAbstractFileByPath: () => null,
        cachedRead: async () => JSON.stringify({ filters: { and: ['file.inFolder("300-game/绝区零/人物")'] } }),
        getMarkdownFiles: () => [zzzFile],
        on: () => ({}),
      },
    } as any;

    const plugin = new BasesPropertyScopePlugin(app, {} as any);
    await plugin.onload();
    plugin.settings.excludedProperties = ["tags"];
    await (plugin as any).refreshActiveBase();
    (plugin as any).menuActiveUntil = Date.now() + 10_000;

    const result = app.metadataTypeManager.getAllProperties() as Record<string, unknown>;
    expect(Object.keys(result)).toEqual(["属性"]);

    plugin.onunload();
  });

  it("does not fall back to the full vault list when exclusions remove every scoped property", async () => {
    const baseFile = new TFile("300-game/绝区零/绝区零人物筛选.base");
    const zzzFile = makeFile("300-game/绝区零/人物/艾莲.md", { tags: ["game/绝区零"] });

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
          组织: { name: "组织", widget: "text" },
        }),
      },
      metadataCache: {
        on: () => ({}),
        getFileCache: (file: any) => ({ frontmatter: file.frontmatter }),
      },
      vault: {
        getAbstractFileByPath: () => null,
        cachedRead: async () => JSON.stringify({ filters: { and: ['file.inFolder("300-game/绝区零/人物")'] } }),
        getMarkdownFiles: () => [zzzFile],
        on: () => ({}),
      },
    } as any;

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
