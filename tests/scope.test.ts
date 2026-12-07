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
    expect(normalizeVaultPath("Games\\GameA\\Characters\\")).toBe("Games/GameA/Characters");
    expect(normalizeVaultPath("/Games/GameA/Characters/")).toBe("Games/GameA/Characters");
  });
});

describe("isPathInFolder", () => {
  it("matches children but not similarly named siblings", () => {
    expect(isPathInFolder("Games/GameA/Characters/Alice.md", "Games/GameA/Characters")).toBe(true);
    expect(isPathInFolder("Games/GameA/Characters2/Alice.md", "Games/GameA/Characters")).toBe(false);
    expect(isPathInFolder("Games/GameA/Characters", "Games/GameA/Characters")).toBe(true);
  });
});

describe("collectFolderFilters", () => {
  it("ignores folders excluded by a not branch", () => {
    const filters = {
      and: [
        { or: ['file.inFolder("Games/GameA/Characters")', 'file.hasTag("game/example")'] },
        { not: ['file.inFolder("Archive")'] },
      ],
    };
    expect(collectFolderFilters(filters)).toEqual(["Games/GameA/Characters"]);
  });

  it("ignores negated inFolder expressions", () => {
    expect(collectFolderFilters(['! file.inFolder("Archive")', 'file.inFolder("Games/GameA/Characters")'])).toEqual([
      "Games/GameA/Characters",
    ]);
    expect(collectFolderFilters(['not file.inFolder("Archive")'])).toEqual([]);
  });

  it("returns an empty array for non-folder filters", () => {
    expect(collectFolderFilters({ and: ['file.hasTag("game/example")'] })).toEqual([]);
  });
});

describe("collectBaseFolderFilters", () => {
  it("includes folder filters declared on individual views", () => {
    const config = {
      filters: { and: ['file.hasTag("game/example")'] },
      views: [{ filters: { and: ['file.inFolder("Games/GameA/Characters")'] } }],
    };
    expect(collectBaseFolderFilters(config)).toEqual(["Games/GameA/Characters"]);
  });

  it("finds rule text in the compiled query shape returned by Bases", () => {
    const config = {
      filters: {
        conjunction: "and",
        filters: [{ rule: { text: 'file.inFolder("Games/GameA/Characters")' } }],
      },
    };
    expect(collectBaseFolderFilters(config as any)).toEqual(["Games/GameA/Characters"]);
  });

  it("finds folder filters in the runtime view.query shape", () => {
    const config = {
      views: [{ query: { filters: { filters: [{ rule: { text: 'file.inFolder("Games/GameA/Characters")' } }] } } }],
    };
    expect(collectBaseFolderFilters(config as any)).toEqual(["Games/GameA/Characters"]);
  });
});

describe("stripPropertyPrefix", () => {
  it("keeps note properties and drops file/formula ids", () => {
    expect(stripPropertyPrefix("note.element")).toBe("element");
    expect(stripPropertyPrefix("element")).toBe("element");
    expect(stripPropertyPrefix("file.name")).toBeNull();
    expect(stripPropertyPrefix("formula.CharacterPage")).toBeNull();
  });
});

describe("collectConfigPropertyNames", () => {
  it("collects properties from columns, sorting, grouping and property config", () => {
    const config = {
      properties: {
        "note.updated": { displayName: "Updated" },
        "formula.CharacterPage": { displayName: "name" },
      },
      views: [
        {
          order: ["formula.CharacterPage", "element", "role", "updated"],
          sort: [{ property: "name", direction: "ASC" }],
          groupBy: { property: "role", direction: "ASC" },
        },
      ],
    };
    expect(collectConfigPropertyNames(config)).toEqual(
      expect.arrayContaining(["updated", "element", "role", "name"]),
    );
    expect(collectConfigPropertyNames(config)).not.toContain("CharacterPage");
    expect(collectConfigPropertyNames(config)).not.toContain("formula.CharacterPage");
  });
});

describe("collectFrontmatterKeys", () => {
  it("ignores Obsidian's position metadata", () => {
    expect(collectFrontmatterKeys({ position: {}, element: "Fire", role: "Attacker" })).toEqual(["element", "role"]);
  });
});

describe("filterPropertyMap", () => {
  it("filters by lower-cased property names and preserves values", () => {
    const all = {
      "element": { name: "element", widget: "text" },
      "organization": { name: "organization", widget: "text" },
      "path": { name: "path", widget: "text" },
    };
    const result = filterPropertyMap(all, new Set(["element"]));
    expect(Object.keys(result)).toEqual(["element"]);
    expect(result["element"]).toEqual({ name: "element", widget: "text" });
  });

  it("matches the value name when the map key differs in case", () => {
    const all = {
      "updated": { name: "Updated", widget: "date" },
      "organization": { name: "organization", widget: "text" },
    };
    const result = filterPropertyMap(all, new Set(["updated"]));
    expect(Object.keys(result)).toEqual(["updated"]);
  });
});
