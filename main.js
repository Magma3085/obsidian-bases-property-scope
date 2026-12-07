var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => BasesPropertyScopePlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian2 = require("obsidian");

// src/scope.ts
var IGNORED_FRONTMATTER_KEYS = /* @__PURE__ */ new Set(["position"]);
function normalizeVaultPath(path) {
  return path.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
}
function collectFolderFilters(filters) {
  const folders = /* @__PURE__ */ new Set();
  const seen = /* @__PURE__ */ new Set();
  const visit = (value) => {
    if (value == null) return;
    if (typeof value === "string") {
      const pattern = /file\.inFolder\(\s*["']([^"']+)["']\s*\)/g;
      let match;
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
    for (const [key, child] of Object.entries(value)) {
      if (key.toLowerCase() === "not") continue;
      visit(child);
    }
  };
  visit(filters);
  return Array.from(folders);
}
function collectBaseFolderFilters(config) {
  var _a, _b;
  if (!config) return [];
  const filters = [];
  if (config.filters !== void 0) filters.push(config.filters);
  for (const view of (_a = config.views) != null ? _a : []) {
    filters.push(view.filters);
    filters.push((_b = view.query) == null ? void 0 : _b.filters);
  }
  return collectFolderFilters(filters);
}
function stripPropertyPrefix(id) {
  const value = id.trim();
  if (!value) return null;
  if (value.toLowerCase().startsWith("note.")) return value.slice(5);
  const lower = value.toLowerCase();
  if (lower === "file" || lower.startsWith("file.")) return null;
  if (lower.startsWith("formula.")) return null;
  return value;
}
function collectConfigPropertyNames(config) {
  var _a, _b, _c, _d, _e, _f;
  if (!config) return [];
  const names = /* @__PURE__ */ new Set();
  for (const key of Object.keys((_a = config.properties) != null ? _a : {})) {
    const name = stripPropertyPrefix(key);
    if (name) names.add(name);
  }
  for (const view of (_b = config.views) != null ? _b : []) {
    for (const id of (_c = view.order) != null ? _c : []) {
      const name = stripPropertyPrefix(String(id));
      if (name) names.add(name);
    }
    for (const sort of (_d = view.sort) != null ? _d : []) {
      const name = stripPropertyPrefix(String((_e = sort == null ? void 0 : sort.property) != null ? _e : ""));
      if (name) names.add(name);
    }
    if (view.groupBy && typeof view.groupBy === "object") {
      const name = stripPropertyPrefix(String((_f = view.groupBy.property) != null ? _f : ""));
      if (name) names.add(name);
    }
  }
  return Array.from(names);
}
function collectFrontmatterKeys(frontmatter) {
  if (!frontmatter || typeof frontmatter !== "object") return [];
  return Object.keys(frontmatter).filter((key) => !IGNORED_FRONTMATTER_KEYS.has(key.toLowerCase()));
}
function filterPropertyMap(allProperties, allowed) {
  const result = {};
  for (const [key, value] of Object.entries(allProperties)) {
    const rawName = value == null ? void 0 : value.name;
    const name = typeof rawName === "string" ? rawName.toLowerCase() : key.toLowerCase();
    if (allowed.has(key.toLowerCase()) || allowed.has(name)) {
      result[key] = value;
    }
  }
  return result;
}

// src/settings.ts
var import_obsidian = require("obsidian");
var BasesPropertyScopeSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.scopedPlugin = plugin;
  }
  getSettingDefinitions() {
    return [
      {
        name: "Enable scoped property picker",
        desc: "When disabled, Obsidian's original vault-wide property list is used.",
        control: { type: "toggle", key: "enabled", defaultValue: true }
      },
      {
        name: "Use folder fallback",
        desc: "Also include properties from notes inside folders referenced by file.inFolder(...). This keeps properties available when the current view is filtered to a small result set.",
        control: { type: "toggle", key: "folderFallback", defaultValue: true }
      },
      {
        name: "Shift-click for all properties",
        desc: "Hold Shift while opening a Bases property menu to temporarily show the full vault-wide list.",
        control: { type: "toggle", key: "shiftBypass", defaultValue: true }
      },
      {
        name: "Excluded properties",
        desc: "Comma-separated property names that should never appear in the scoped menus. Example: tags, aliases",
        control: { type: "text", key: "excludedProperties", defaultValue: "" }
      }
    ];
  }
  getControlValue(key) {
    if (key === "excludedProperties") {
      return this.scopedPlugin.settings.excludedProperties.join(", ");
    }
    return this.scopedPlugin.settings[key];
  }
  async setControlValue(key, value) {
    switch (key) {
      case "enabled":
        if (typeof value === "boolean") this.scopedPlugin.settings.enabled = value;
        break;
      case "folderFallback":
        if (typeof value === "boolean") this.scopedPlugin.settings.folderFallback = value;
        break;
      case "shiftBypass":
        if (typeof value === "boolean") this.scopedPlugin.settings.shiftBypass = value;
        break;
      case "excludedProperties":
        if (typeof value === "string") {
          this.scopedPlugin.settings.excludedProperties = value.split(",").map((part) => part.trim()).filter(Boolean);
        } else if (Array.isArray(value)) {
          this.scopedPlugin.settings.excludedProperties = value.filter(
            (part) => typeof part === "string"
          );
        }
        break;
      default:
        break;
    }
    await this.scopedPlugin.saveSettings();
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("p", {
      text: "Native Bases lists every property in the vault. This plugin narrows the filter and property menus to properties that belong to the active base."
    });
    new import_obsidian.Setting(containerEl).setName("Enable scoped property picker").setDesc("When disabled, Obsidian's original vault-wide property list is used.").addToggle(
      (toggle) => toggle.setValue(this.scopedPlugin.settings.enabled).onChange(async (value) => {
        this.scopedPlugin.settings.enabled = value;
        await this.scopedPlugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Use folder fallback").setDesc(
      "Also include properties from notes inside folders referenced by file.inFolder(...). This keeps properties available when the current view is filtered to a small result set."
    ).addToggle(
      (toggle) => toggle.setValue(this.scopedPlugin.settings.folderFallback).onChange(async (value) => {
        this.scopedPlugin.settings.folderFallback = value;
        await this.scopedPlugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Shift-click for all properties").setDesc("Hold Shift while opening a Bases property menu to temporarily show the full vault-wide list.").addToggle(
      (toggle) => toggle.setValue(this.scopedPlugin.settings.shiftBypass).onChange(async (value) => {
        this.scopedPlugin.settings.shiftBypass = value;
        await this.scopedPlugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Excluded properties").setDesc("Comma-separated property names that should never appear in the scoped menus. Example: tags, aliases").addText(
      (text) => text.setPlaceholder("tags, aliases").setValue(this.scopedPlugin.settings.excludedProperties.join(", ")).onChange(async (value) => {
        this.scopedPlugin.settings.excludedProperties = value.split(",").map((part) => part.trim()).filter(Boolean);
        await this.scopedPlugin.saveSettings();
      })
    );
  }
};

// src/main.ts
var DEFAULT_SETTINGS = {
  enabled: true,
  folderFallback: true,
  shiftBypass: true,
  excludedProperties: []
};
var MENU_GRACE_MS = 1e3;
var TARGET_VIEW_TTL_MS = 15e3;
function isBaseConfig(value) {
  return typeof value === "object" && value !== null;
}
var BasesPropertyScopePlugin = class extends import_obsidian2.Plugin {
  constructor() {
    super(...arguments);
    this.settings = { ...DEFAULT_SETTINGS };
    this.metadataManager = null;
    this.originalGetAllProperties = null;
    this.wrappedGetAllProperties = null;
    this.unloaded = false;
    this.activeBasePath = null;
    this.activeBaseConfig = null;
    this.activeController = null;
    this.refreshGeneration = 0;
    this.refreshTimer = null;
    this.menuActiveUntil = 0;
    this.bypassUntil = 0;
    this.targetedBasesView = null;
    this.targetedViewUntil = 0;
    this.folderPropertyCache = /* @__PURE__ */ new Map();
    this.baseConfigCache = /* @__PURE__ */ new Map();
    this.scheduleRefresh = () => {
      if (this.refreshTimer !== null) {
        window.clearTimeout(this.refreshTimer);
      }
      this.refreshTimer = window.setTimeout(() => {
        this.refreshTimer = null;
        void this.refreshActiveBase();
      }, 0);
    };
    this.handlePointerDown = (event) => {
      var _a;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const trigger = target.closest(".filter-property-select, .bases-toolbar-properties-menu");
      if (!trigger) {
        if (!target.closest(".bases-toolbar-menu, .suggestion-container, .menu, .popover")) {
          this.menuActiveUntil = 0;
          this.bypassUntil = 0;
          this.targetedBasesView = null;
        }
        return;
      }
      this.targetedBasesView = (_a = this.findBasesViewForElement(trigger)) != null ? _a : this.getActiveBasesView();
      this.targetedViewUntil = Date.now() + TARGET_VIEW_TTL_MS;
      if (event.shiftKey && this.settings.shiftBypass) {
        this.bypassUntil = Date.now() + 5e3;
        new import_obsidian2.Notice("Bases Property Scope: showing all properties for 5 seconds");
        return;
      }
      this.menuActiveUntil = Date.now() + MENU_GRACE_MS;
    };
    this.handleClick = (event) => {
      var _a;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const trigger = target.closest(".filter-property-select, .bases-toolbar-properties-menu");
      if (!trigger) return;
      this.targetedBasesView = (_a = this.findBasesViewForElement(trigger)) != null ? _a : this.targetedBasesView;
      this.targetedViewUntil = Date.now() + TARGET_VIEW_TTL_MS;
      if (!event.shiftKey) {
        this.menuActiveUntil = Date.now() + MENU_GRACE_MS;
      }
    };
    this.handleKeyDown = (event) => {
      if (event.key !== "Escape") return;
      this.menuActiveUntil = 0;
      this.bypassUntil = 0;
      this.targetedBasesView = null;
    };
  }
  async onload() {
    await this.loadSettings();
    this.addSettingTab(new BasesPropertyScopeSettingTab(this.app, this));
    this.addCommand({
      id: "toggle-scoped-properties",
      name: "Toggle scoped properties",
      callback: async () => {
        this.settings.enabled = !this.settings.enabled;
        await this.saveSettings();
        new import_obsidian2.Notice(
          this.settings.enabled ? "Bases Property Scope: enabled" : "Bases Property Scope: disabled (vault-wide properties)"
        );
      }
    });
    this.registerEvent(this.app.workspace.on("active-leaf-change", this.scheduleRefresh));
    this.registerEvent(this.app.workspace.on("layout-change", this.scheduleRefresh));
    this.registerEvent(this.app.workspace.on("file-open", this.scheduleRefresh));
    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (file instanceof import_obsidian2.TFile && file.extension === "base") {
          this.baseConfigCache.delete(file.path);
        }
        if (this.activeBasePath && file.path === this.activeBasePath) {
          this.scheduleRefresh();
        }
      })
    );
    const clearCaches = () => {
      this.folderPropertyCache.clear();
      this.baseConfigCache.clear();
    };
    this.registerEvent(this.app.metadataCache.on("changed", () => this.folderPropertyCache.clear()));
    this.registerEvent(this.app.vault.on("create", clearCaches));
    this.registerEvent(this.app.vault.on("delete", clearCaches));
    this.registerEvent(this.app.vault.on("rename", clearCaches));
    this.registerDomEvent(activeDocument, "pointerdown", this.handlePointerDown, true);
    this.registerDomEvent(activeDocument, "click", this.handleClick, true);
    this.registerDomEvent(activeDocument, "keydown", this.handleKeyDown, true);
    const onReady = () => {
      this.installHook();
      this.scheduleRefresh();
    };
    if (this.app.workspace.layoutReady) {
      onReady();
    } else {
      this.app.workspace.onLayoutReady(onReady);
    }
  }
  onunload() {
    this.unloaded = true;
    if (this.refreshTimer !== null) {
      window.clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
    this.targetedBasesView = null;
    this.restoreHook();
  }
  async loadSettings() {
    const data = await this.loadData();
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...data != null ? data : {},
      excludedProperties: Array.isArray(data == null ? void 0 : data.excludedProperties) ? data.excludedProperties.filter((value) => typeof value === "string") : []
    };
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  getMetadataTypeManager() {
    var _a;
    const app = this.app;
    return (_a = app.metadataTypeManager) != null ? _a : null;
  }
  getActiveBasesView() {
    const leaf = this.app.workspace.getMostRecentLeaf();
    const view = leaf == null ? void 0 : leaf.view;
    if (!view || typeof view.getViewType !== "function") return null;
    return view.getViewType() === "bases" ? view : null;
  }
  getBasesViewForScope() {
    var _a;
    const target = this.targetedBasesView;
    if (target && Date.now() < this.targetedViewUntil && ((_a = target.containerEl) == null ? void 0 : _a.isConnected) !== false) {
      return target;
    }
    return this.getActiveBasesView();
  }
  findBasesViewForElement(target) {
    var _a;
    for (const leaf of this.app.workspace.getLeavesOfType("bases")) {
      const view = leaf.view;
      if ((_a = view.containerEl) == null ? void 0 : _a.contains(target)) return view;
    }
    return null;
  }
  async refreshActiveBase() {
    const generation = ++this.refreshGeneration;
    const view = this.getActiveBasesView();
    if (!view) {
      this.activeBasePath = null;
      this.activeBaseConfig = null;
      this.activeController = null;
      return;
    }
    const controller = view.controller;
    this.activeController = controller != null ? controller : null;
    if (controller == null ? void 0 : controller.query) {
      this.activeBaseConfig = controller.query;
    }
    const controllerFile = controller == null ? void 0 : controller.currentFile;
    const file = controllerFile instanceof import_obsidian2.TFile ? controllerFile : this.app.workspace.getActiveFile();
    if (!file || file.extension !== "base") {
      this.activeBasePath = null;
      this.activeBaseConfig = null;
      return;
    }
    this.activeBasePath = file.path;
    try {
      const source = await this.app.vault.cachedRead(file);
      if (generation !== this.refreshGeneration) return;
      const config = (0, import_obsidian2.parseYaml)(source);
      this.activeBaseConfig = isBaseConfig(config) ? config : null;
      if (this.activeBaseConfig) {
        this.baseConfigCache.set(file.path, this.activeBaseConfig);
      }
    } catch (error) {
      console.error("[bases-property-scope] Could not read base config", error);
      this.activeBaseConfig = null;
    }
  }
  installHook() {
    if (this.originalGetAllProperties) return;
    const manager = this.getMetadataTypeManager();
    if (!manager) {
      console.warn("[bases-property-scope] metadataTypeManager.getAllProperties is unavailable");
      return;
    }
    const original = manager.getAllProperties.bind(manager);
    const wrapped = () => {
      if (this.unloaded) return original();
      return this.filterAllProperties(original());
    };
    this.metadataManager = manager;
    this.originalGetAllProperties = original;
    this.wrappedGetAllProperties = wrapped;
    try {
      Object.defineProperty(manager, "getAllProperties", {
        configurable: true,
        enumerable: false,
        writable: true,
        value: wrapped
      });
    } catch (error) {
      console.error("[bases-property-scope] Could not install property hook", error);
      this.metadataManager = null;
      this.originalGetAllProperties = null;
      this.wrappedGetAllProperties = null;
    }
  }
  restoreHook() {
    if (!this.metadataManager || !this.originalGetAllProperties) return;
    if (this.metadataManager.getAllProperties === this.wrappedGetAllProperties) {
      try {
        Object.defineProperty(this.metadataManager, "getAllProperties", {
          configurable: true,
          enumerable: false,
          writable: true,
          value: this.originalGetAllProperties
        });
      } catch (error) {
        console.error("[bases-property-scope] Could not restore property hook", error);
      }
    }
    this.metadataManager = null;
    this.originalGetAllProperties = null;
    this.wrappedGetAllProperties = null;
  }
  filterAllProperties(allProperties) {
    if (!this.settings.enabled) return allProperties;
    if (!allProperties || typeof allProperties !== "object") return allProperties;
    if (Date.now() < this.bypassUntil) return allProperties;
    if (!this.isPropertyMenuContext()) return allProperties;
    const allowed = this.getAllowedPropertyNames();
    if (allowed === null) return allProperties;
    return filterPropertyMap(allProperties, allowed);
  }
  isPropertyMenuContext() {
    var _a;
    if (!this.getBasesViewForScope()) return false;
    if (Date.now() < this.menuActiveUntil) return true;
    if (activeDocument.querySelector(".filter-property-select.has-focus")) return true;
    const openPropertiesMenu = activeDocument.querySelector(
      ".bases-toolbar-properties-menu.bases-toolbar-menu"
    );
    if ((_a = openPropertiesMenu == null ? void 0 : openPropertiesMenu.isShown) == null ? void 0 : _a.call(openPropertiesMenu)) return true;
    const propertyMenu = activeDocument.querySelector(".bases-toolbar-properties-menu");
    if (!propertyMenu) return false;
    if (propertyMenu.classList.contains("has-active-menu")) return true;
    if (propertyMenu.querySelector(".bases-toolbar-menu-container, .bases-toolbar-menu")) return true;
    const active = activeDocument.activeElement;
    return active !== null && active.closest(".bases-toolbar-properties-menu") !== null;
  }
  getConfigForController(controller) {
    const controllerFile = controller == null ? void 0 : controller.currentFile;
    if (controllerFile instanceof import_obsidian2.TFile) {
      const cached = this.baseConfigCache.get(controllerFile.path);
      if (cached) return cached;
    }
    if (controller == null ? void 0 : controller.query) {
      const query = controller.query;
      if (query.filters !== void 0 || query.views !== void 0 || query.properties !== void 0) {
        return query;
      }
    }
    return controller === this.activeController ? this.activeBaseConfig : null;
  }
  getAllowedPropertyNames() {
    var _a, _b;
    const allowed = /* @__PURE__ */ new Set();
    const addFrontmatter = (file) => {
      if (!(file instanceof import_obsidian2.TFile)) return;
      const cache = this.app.metadataCache.getFileCache(file);
      for (const key of collectFrontmatterKeys(cache == null ? void 0 : cache.frontmatter)) {
        allowed.add(key.toLowerCase());
      }
    };
    const view = this.getBasesViewForScope();
    const controller = (_a = view == null ? void 0 : view.controller) != null ? _a : this.activeController;
    const config = this.getConfigForController(controller);
    if (controller) {
      if (controller.relevantProperties instanceof Set) {
        for (const property of controller.relevantProperties) {
          allowed.add(String(property).toLowerCase());
        }
      }
      if (controller.results instanceof Map) {
        for (const file of controller.results.keys()) {
          addFrontmatter(file);
        }
      }
      if (typeof controller.getProperties === "function") {
        try {
          for (const propertyId of controller.getProperties()) {
            const name = stripPropertyPrefix(propertyId);
            if (name) allowed.add(name.toLowerCase());
          }
        } catch (error) {
          console.debug("[bases-property-scope] controller.getProperties unavailable", error);
        }
      }
    }
    if (config) {
      for (const name of collectConfigPropertyNames(config)) {
        allowed.add(name.toLowerCase());
      }
      if (this.settings.folderFallback) {
        for (const folder of collectBaseFolderFilters(config)) {
          for (const name of this.getFolderPropertyNames(folder)) {
            allowed.add(name.toLowerCase());
          }
        }
      }
    }
    const hasScope = allowed.size > 0;
    for (const raw of this.settings.excludedProperties) {
      const name = (_b = stripPropertyPrefix(raw)) != null ? _b : raw.trim();
      if (name) allowed.delete(name.toLowerCase());
    }
    return hasScope ? allowed : null;
  }
  getFolderPropertyNames(folder) {
    const cached = this.folderPropertyCache.get(folder);
    if (cached) return cached;
    const names = /* @__PURE__ */ new Set();
    const root = this.app.vault.getAbstractFileByPath(folder);
    const visit = (node) => {
      if (node instanceof import_obsidian2.TFile) {
        if (node.extension === "md") {
          const cache = this.app.metadataCache.getFileCache(node);
          for (const key of collectFrontmatterKeys(cache == null ? void 0 : cache.frontmatter)) {
            names.add(key);
          }
        }
        return;
      }
      if (node instanceof import_obsidian2.TFolder) {
        node.children.forEach(visit);
      }
    };
    if (root) visit(root);
    this.folderPropertyCache.set(folder, names);
    return names;
  }
};
