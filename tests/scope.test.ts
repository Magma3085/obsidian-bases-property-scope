import { describe, expect, it } from "vitest";
import {
  collectBaseFolderFilters,
  collectConfigPropertyNames,
  collectFolderFilters,
  collectFrontmatterKeys,
  filterPropertyMap,
  isPathInFolder,
  normalizeVaultPath,
  stripPropertyPrefix,
} from "../src/scope";

describe("normalizeVaultPath", () => {
  it("normalizes slashes and trailing separators", () => {
    expect(normalizeVaultPath("300-game\\绝区零\\人物\\")).toBe("300-game/绝区零/人物");
    expect(normalizeVaultPath("/300-game/绝区零/人物/")).toBe("300-game/绝区零/人物");
  });
});

describe("isPathInFolder", () => {
  it("matches children but not similarly named siblings", () => {
    expect(isPathInFolder("300-game/绝区零/人物/艾莲.md", "300-game/绝区零/人物")).toBe(true);
    expect(isPathInFolder("300-game/绝区零/人物2/艾莲.md", "300-game/绝区零/人物")).toBe(false);
    expect(isPathInFolder("300-game/绝区零/人物", "300-game/绝区零/人物")).toBe(true);
  });
});

describe("collectFolderFilters", () => {
  it("ignores folders excluded by a not branch", () => {
    const filters = {
      and: [
        { or: ['file.inFolder("300-game/绝区零/人物")', 'file.hasTag("game/zzz")'] },
        { not: ['file.inFolder("9999-归档")'] },
      ],
    };
    expect(collectFolderFilters(filters)).toEqual(["300-game/绝区零/人物"]);
  });

  it("ignores negated inFolder expressions", () => {
    expect(collectFolderFilters(['! file.inFolder("9999-归档")', 'file.inFolder("300-game/绝区零/人物")'])).toEqual([
      "300-game/绝区零/人物",
    ]);
    expect(collectFolderFilters(['not file.inFolder("9999-归档")'])).toEqual([]);
  });

  it("returns an empty array for non-folder filters", () => {
    expect(collectFolderFilters({ and: ['file.hasTag("game/zzz")'] })).toEqual([]);
  });
});

describe("collectBaseFolderFilters", () => {
  it("includes folder filters declared on individual views", () => {
    const config = {
      filters: { and: ['file.hasTag("game/zzz")'] },
      views: [{ filters: { and: ['file.inFolder("300-game/绝区零/人物")'] } }],
    };
    expect(collectBaseFolderFilters(config)).toEqual(["300-game/绝区零/人物"]);
  });

  it("finds rule text in the compiled query shape returned by Bases", () => {
    const config = {
      filters: {
        conjunction: "and",
        filters: [{ rule: { text: 'file.inFolder("300-game/绝区零/人物")' } }],
      },
    };
    expect(collectBaseFolderFilters(config as any)).toEqual(["300-game/绝区零/人物"]);
  });

  it("finds folder filters in the runtime view.query shape", () => {
    const config = {
      views: [{ query: { filters: { filters: [{ rule: { text: 'file.inFolder("300-game/绝区零/人物")' } }] } } }],
    };
    expect(collectBaseFolderFilters(config as any)).toEqual(["300-game/绝区零/人物"]);
  });
});

describe("stripPropertyPrefix", () => {
  it("keeps note properties and drops file/formula ids", () => {
    expect(stripPropertyPrefix("note.属性")).toBe("属性");
    expect(stripPropertyPrefix("属性")).toBe("属性");
    expect(stripPropertyPrefix("file.name")).toBeNull();
    expect(stripPropertyPrefix("formula.角色页")).toBeNull();
  });
});

describe("collectConfigPropertyNames", () => {
  it("collects properties from columns, sorting, grouping and property config", () => {
    const config = {
      properties: {
        "note.updated": { displayName: "更新日期" },
        "formula.角色页": { displayName: "角色" },
      },
      views: [
        {
          order: ["formula.角色页", "属性", "特性", "updated"],
          sort: [{ property: "角色", direction: "ASC" }],
          groupBy: { property: "特性", direction: "ASC" },
        },
      ],
    };
    expect(collectConfigPropertyNames(config)).toEqual(
      expect.arrayContaining(["updated", "属性", "特性", "角色"]),
    );
    expect(collectConfigPropertyNames(config)).not.toContain("角色页");
    expect(collectConfigPropertyNames(config)).not.toContain("formula.角色页");
  });
});

describe("collectFrontmatterKeys", () => {
  it("ignores Obsidian's position metadata", () => {
    expect(collectFrontmatterKeys({ position: {}, 属性: "火", 特性: "强攻" })).toEqual(["属性", "特性"]);
  });
});

describe("filterPropertyMap", () => {
  it("filters by lower-cased property names and preserves values", () => {
    const all = {
      "属性": { name: "属性", widget: "text" },
      "组织": { name: "组织", widget: "text" },
      "命途": { name: "命途", widget: "text" },
    };
    const result = filterPropertyMap(all, new Set(["属性"]));
    expect(Object.keys(result)).toEqual(["属性"]);
    expect(result["属性"]).toEqual({ name: "属性", widget: "text" });
  });

  it("matches the value name when the map key differs in case", () => {
    const all = {
      "updated": { name: "Updated", widget: "date" },
      "组织": { name: "组织", widget: "text" },
    };
    const result = filterPropertyMap(all, new Set(["updated"]));
    expect(Object.keys(result)).toEqual(["updated"]);
  });
});
