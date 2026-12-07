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

- `Games/GameA/Characters.base` opens with `viewType: "bases"`.
- `view.controller.results.size` matches the number of notes in the test Base.
- `view.controller.relevantProperties` contains `tags`, `type`, `name`, `level`, `element`, `role`, `updated`, `status` and `position`.
- The vault-wide registry still contains `organization`, `system` and `path`, which is the problem this plugin scopes away.

## Manual check in a copy vault

Use a copy of the vault first; do not test against the only copy of your notes.

1. Copy `main.js`, `manifest.json` and `styles.css` into `<copy-vault>/.obsidian/plugins/bases-property-scope/`.
2. Enable the plugin and open `Games/GameA/Characters.base`.
3. Click the **Filter** button and open the property dropdown. Expected properties include things such as `type`, `name`, `level`, `element`, `role`, `updated` and `status`; `organization`, `system` and `path` should not be listed.
4. Click the **Properties** toolbar button. The optional-property list should follow the same scope.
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
