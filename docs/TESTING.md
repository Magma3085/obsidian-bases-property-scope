# Testing notes

## Automated

```bash
pnpm install
pnpm test
pnpm build
```

The current suite has 17 passing tests:

- `tests/scope.test.ts` (13 tests): folder-filter parsing (including `not` branches), property-prefix handling, config property collection, frontmatter filtering.
- `tests/plugin.integration.test.ts` (4 tests): mocked Obsidian app exercises the `getAllProperties` hook, folder fallback, and excluded properties.

An additional read-only smoke check against the live Obsidian 1.15.1 app confirmed:

- `300-game/绝区零/绝区零人物筛选.base` opens with `viewType: "bases"`.
- `view.controller.results.size` is `33`.
- `view.controller.relevantProperties` contains `tags`, `类型`, `角色`, `等级`, `属性`, `特性`, `updated`, `重写状态` and `定位`.
- The vault-wide registry still contains `组织`, `体系` and `命途`, which is the problem this plugin scopes away.

## Manual check in a copy vault

Use a copy of the vault first; do not test against the only copy of your notes.

1. Copy `main.js`, `manifest.json` and `styles.css` into `<copy-vault>/.obsidian/plugins/bases-property-scope/`.
2. Enable the plugin and open `300-game/绝区零/绝区零人物筛选.base`.
3. Click the **筛选** button and open the property dropdown. Expected properties include things such as `类型`, `角色`, `等级`, `属性`, `特性`, `updated` and `重写状态`; `组织`, `体系` and `命途` should not be listed.
4. Click the **属性** toolbar button. The optional-property list should follow the same scope.
5. Hold `Shift` and click either button. The full vault-wide property list should appear for five seconds.
6. Disable the plugin and repeat step 3. The full vault-wide list should return.

## What to inspect in Obsidian

- The filter combobox button has the class `filter-property-select`; the open dropdown triggers `metadataTypeManager.getAllProperties()` each time the search input changes.
- The standalone Bases view exposes `WorkspaceLeaf.view.controller`, with `results` and `relevantProperties`.
- The plugin does not write to notes or `.base` files. Check `git diff` in a test vault if needed.

## Runtime DOM check (Obsidian 1.15.1)

When the filter panel is open, the real DOM containers are:

- `.menu.bases-toolbar-menu.bases-toolbar-filter-menu` for the filter panel
- `.suggestion-container.combobox` for the filter property dropdown
- the search input is inside the `.suggestion-container`

The Shift-click bypass guard therefore treats `.menu`, `.suggestion-container`, `.bases-toolbar-menu` and `.popover` as menu surfaces, so clicking the search input does not clear `bypassUntil`.

`controller.query.filters` is a compiled object with `rule.text` strings rather than the raw YAML text. `collectBaseFolderFilters()` walks nested `query`/`filters` objects and reads those `rule.text` values, so folder fallback still works with the live query object.
