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
  return path.replace(/\\/g, "/").replace(/\/+$/, "");
}
function isPathInFolder(filePath, folder) {
  const file = normalizeVaultPath(filePath);
  const root = normalizeVaultPath(folder);
  if (root === "") return true;
  return file === root || file.startsWith(`${root}/`);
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
    Object.values(value).forEach(visit);
  };
  visit(filters);
  return Array.from(folders);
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
  var _a;
  const result = {};
  for (const [key, value] of Object.entries(allProperties)) {
    const name = String((_a = value == null ? void 0 : value.name) != null ? _a : key).toLowerCase();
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
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "Bases Property Scope" });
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
var BasesPropertyScopePlugin = class extends import_obsidian2.Plugin {
  constructor() {
    super(...arguments);
    this.settings = { ...DEFAULT_SETTINGS };
    this.metadataManager = null;
    this.originalGetAllProperties = null;
    this.wrappedGetAllProperties = null;
    this.activeBasePath = null;
    this.activeBaseConfig = null;
    this.activeController = null;
    this.refreshGeneration = 0;
    this.menuActiveUntil = 0;
    this.bypassUntil = 0;
    this.scheduleRefresh = () => {
      window.setTimeout(() => {
        void this.refreshActiveBase();
      }, 0);
    };
    this.handlePointerDown = (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const trigger = target.closest(".filter-property-select, .bases-toolbar-properties-menu");
      if (!trigger) return;
      if (event.shiftKey && this.settings.shiftBypass) {
        this.bypassUntil = Date.now() + 5e3;
        new import_obsidian2.Notice("Bases Property Scope: showing all properties for 5 seconds");
        return;
      }
      this.menuActiveUntil = Date.now() + 1e4;
    };
    this.handleClick = (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest(".filter-property-select, .bases-toolbar-properties-menu")) {
        this.menuActiveUntil = Date.now() + 1e4;
      }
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
        if (this.activeBasePath && file.path === this.activeBasePath) {
          this.scheduleRefresh();
        }
      })
    );
    this.registerDomEvent(document, "pointerdown", this.handlePointerDown, true);
    this.registerDomEvent(document, "click", this.handleClick, true);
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
  getActiveBasesView() {
    var _a;
    const view = (_a = this.app.workspace.activeLeaf) == null ? void 0 : _a.view;
    if (!view || typeof view.getViewType !== "function") return null;
    return view.getViewType() === "bases" ? view : null;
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
      this.activeBaseConfig = config && typeof config === "object" ? config : null;
    } catch (error) {
      console.error("[bases-property-scope] Could not read base config", error);
      this.activeBaseConfig = null;
    }
  }
  installHook() {
    if (this.originalGetAllProperties) return;
    const manager = this.app.metadataTypeManager;
    if (!manager || typeof manager.getAllProperties !== "function") {
      console.warn("[bases-property-scope] metadataTypeManager.getAllProperties is unavailable");
      return;
    }
    const original = manager.getAllProperties;
    const plugin = this;
    const wrapped = function(...args) {
      const result = original.apply(this, args);
      return plugin.filterAllProperties(result);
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
    if (allowed.size === 0) return allProperties;
    return filterPropertyMap(allProperties, allowed);
  }
  isPropertyMenuContext() {
    var _a;
    if (!this.getActiveBasesView()) return false;
    if (Date.now() < this.menuActiveUntil) return true;
    if (document.querySelector(".filter-property-select.has-focus")) return true;
    const openPropertiesMenu = document.querySelector(".bases-toolbar-properties-menu.bases-toolbar-menu");
    if (openPropertiesMenu && ((_a = openPropertiesMenu.isShown) == null ? void 0 : _a.call(openPropertiesMenu))) return true;
    const propertyMenu = document.querySelector(".bases-toolbar-properties-menu");
    if (!propertyMenu) return false;
    if (propertyMenu.classList.contains("has-active-menu")) return true;
    if (propertyMenu.querySelector(".bases-toolbar-menu-container, .bases-toolbar-menu")) return true;
    const active = document.activeElement;
    return active instanceof HTMLElement && active.closest(".bases-toolbar-properties-menu") !== null;
  }
  getAllowedPropertyNames() {
    const allowed = /* @__PURE__ */ new Set();
    const addFrontmatter = (file) => {
      if (!(file instanceof import_obsidian2.TFile)) return;
      const cache = this.app.metadataCache.getFileCache(file);
      for (const key of collectFrontmatterKeys(cache == null ? void 0 : cache.frontmatter)) {
        allowed.add(key.toLowerCase());
      }
    };
    const controller = this.activeController;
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
    if (this.activeBaseConfig) {
      for (const name of collectConfigPropertyNames(this.activeBaseConfig)) {
        allowed.add(name.toLowerCase());
      }
      if (this.settings.folderFallback) {
        const folders = collectFolderFilters(this.activeBaseConfig.filters);
        if (folders.length > 0) {
          for (const file of this.app.vault.getMarkdownFiles()) {
            if (folders.some((folder) => isPathInFolder(file.path, folder))) {
              addFrontmatter(file);
            }
          }
        }
      }
    }
    for (const name of this.settings.excludedProperties) {
      allowed.delete(name.trim().toLowerCase());
    }
    return allowed;
  }
};
