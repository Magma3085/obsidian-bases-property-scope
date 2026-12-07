# Obsidian Bases property-picker investigation

Verified against Obsidian **1.15.1** (`/Applications/Obsidian.app/Contents/Resources/obsidian.asar`).

## What the filter dropdown calls

The Bases filter row creates a property combobox whose button has the CSS class `filter-property-select`:

```js
this.leftInputEl = new mf(queryController, container)
  .setPlaceholder(...)
  .filterProperties((property) => property !== "note.tags" && property !== "file.backlinks")
  ...
this.leftInputEl.buttonEl.addClass("filter-property-select");
```

`mf.getItems()` builds the list as:

```js
let allNoteProperties = Object.values(this.app.metadataTypeManager.getAllProperties());
let items = this.queryController.getProperties()
  .filter((id) => parsePropertyId(id).type !== "note")
  .concat(allNoteProperties.map((property) => `note.${property.name}`));
```

So the `note.*` entries come from the **vault-wide** `metadataTypeManager` registry, not from the Base result set.

## When it is called

`getItems()` is called from `getSuggestions(query)` each time the combobox opens and each time the user types in the search input. That means the scope must remain active for the whole lifetime of the popover, not just for the initial click.

The popover can be detected with:

- `.filter-property-select.has-focus` while the filter dropdown is open;
- `.bases-toolbar-properties-menu` for the toolbar Properties menu.

## Accessible Bases state

The standalone Bases view (`viewType === "bases"`) keeps a `controller`:

```js
const view = app.workspace.activeLeaf?.view;
const controller = view.controller;
```

Useful controller fields in 1.15.1:

- `controller.results`: `Map<TFile, BasesEntry>` of files matching the Base-level and view-level filters.
- `controller.relevantProperties`: `Set<string>` of lower-cased property keys found in the currently rendered rows.
- `controller.getProperties()`: returns `file.*`, `note.*` and `formula.*` property ids relevant to the Base.
- `controller.currentFile`: the `.base` file (may be null in a main-area view; fall back to `app.workspace.getActiveFile()`).

The plugin uses `controller.results` + `metadataCache.getFileCache(file).frontmatter` for the live result set, and parses the `.base` YAML for `file.inFolder(...)` folders as a fallback when a view filter reduces the result set too far.

## Hook point

The core filter menu uses:

```js
app.metadataTypeManager.getAllProperties()
```

The plugin replaces that method on the instance with a wrapper. While a Bases property menu is open, the wrapper returns a filtered object; otherwise it returns the original map untouched. `onunload` restores the original method.

This is an internal API and may change in a future Obsidian release; the rest of the plugin is isolated so it can be adapted or disabled without touching vault data.

## Runtime shape observed in the live app (1.15.1)

`controller.query.filters` is not the raw YAML string; it is a compiled object shaped like:

```json
{
  "conjunction": "and",
  "filters": [
    { "rule": { "text": "file.inFolder(\"Games/GameA/Characters\")" } }
  ]
}
```

`collectFolderFilters()` deliberately walks nested object values, so it still finds the original `rule.text` string. The plugin also caches the parsed `.base` YAML by file path and uses that cached config first for a controller whose `currentFile` is known.

The filter panel and its property dropdown use these DOM classes in 1.15.1:

- filter panel: `.menu.bases-toolbar-menu.bases-toolbar-filter-menu`
- property dropdown: `.suggestion-container.combobox`
- search input: inside the `.suggestion-container`

This is why the Shift-click bypass guard accepts `.bases-toolbar-menu`, `.suggestion-container`, `.menu` and `.popover`.
