# Bases Property Scope

[中文说明](#中文说明) · [English](#english)

## 中文说明

Obsidian 原生 Bases 的筛选属性下拉会列出**整个 vault** 的所有笔记属性，而不是当前 Base 结果集里的属性。这个插件把 Bases 的「筛选属性」和「属性」菜单限制在当前 Base 相关的属性范围内，同时保留原生 Bases 的搜索、图标、属性类型、快捷键和编辑体验。

- 只影响 Bases 的属性菜单，不改笔记、不改 `.base` 文件。
- 默认从当前 Base 的 `controller.results`、`controller.relevantProperties` 和视图配置收集属性。
- 对 `file.inFolder("...")` 的 Base 自动按目录兜底，避免当前视图筛选太窄时漏掉同目录属性。
- 按住 `Shift` 点击「筛选 / 属性」按钮可临时显示全库属性。
- 插件停用后立即恢复 Obsidian 原生行为。

## English

Native Obsidian Bases shows every note property in the vault in its filter property picker. This plugin narrows the Bases filter and property menus to properties that belong to the active base, while keeping the native Bases UI, search, icons, property-type inference and keyboard shortcuts intact.

It does not modify your notes or `.base` files. It only wraps the property metadata used by the Bases menus at runtime.

### Features

- Scopes the Bases filter property picker and the toolbar Properties menu.
- Collects properties from:
  - the active Base controller's current result set (`controller.results` and `relevantProperties`);
  - the properties referenced by the Base's views (`order`, `sort`, `groupBy`) and `properties` config;
  - all notes inside folders referenced by `file.inFolder(...)` when folder fallback is enabled.
- `Shift`-click the filter or Properties button to bypass the scope for five seconds.
- Command palette: **Bases Property Scope: Toggle scoped properties**.
- Settings for enabling/disabling, folder fallback, Shift bypass and excluded property names.

### Installation (manual)

1. Create the folder `<vault>/.obsidian/plugins/bases-property-scope/`.
2. Copy `main.js`, `manifest.json` and `styles.css` from this project into that folder. Do not copy `node_modules`.
3. Reload Obsidian and enable **Bases Property Scope** in **Settings → Community plugins**.

### How it works

Obsidian's core Bases code builds the filter property list from `metadataTypeManager.getAllProperties()`, which is a vault-wide property registry. The plugin wraps that method while a Bases property menu is open and returns only the properties relevant to the active Base. The wrapper is active only in a Bases view and only while the filter/property menu is open, so it does not affect normal note property editing.

The current Base view object exposes a `controller` with `results` (files matching the Base's filters) and `relevantProperties` (properties found in the rendered rows). Before falling back to the view configuration, the plugin reads frontmatter keys from those files directly through `metadataCache`, which keeps the scope correct even for tag-based or nested-filter Bases.

### Limitations

- The plugin depends on Obsidian's internal Bases object shape (`WorkspaceLeaf.view.controller`) and `metadataTypeManager.getAllProperties`. It is tested against Obsidian 1.15.1; future Obsidian versions may need an update.
- Embedded Bases inside Markdown notes are not covered in the first version. Standalone `.base` tabs are covered.
- If a Base has no `file.inFolder(...)` filter and its current view is filtered to zero rows, only properties explicitly referenced by the view config are available. Disable folder fallback or add a folder filter if you need more.
- The property menu is intentionally scoped too. Use Shift-click when you need to add a filter on a property that has not appeared in the Base yet.

### Development

```bash
pnpm install
pnpm test
pnpm build
```

`pnpm build` produces `main.js` in the plugin root. See [docs/TESTING.md](docs/TESTING.md) for the manual copy-vault check.

### Release attestations

Release assets are built and attested by [.github/workflows/attest-release.yml](.github/workflows/attest-release.yml). Run the **Attest release assets** workflow with the release tag (for example `0.1.0`); it rebuilds the plugin, creates GitHub artifact attestations for `main.js`, `styles.css` and `manifest.json`, and uploads the attested assets to the matching release.

### License

MIT © 2026 Magma3085
