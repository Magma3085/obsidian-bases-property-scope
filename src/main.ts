import { Notice, Plugin, TFile, TFolder, parseYaml } from "obsidian";
import {
  collectBaseFolderFilters,
  collectConfigPropertyNames,
  collectFrontmatterKeys,
  filterPropertyMap,
  stripPropertyPrefix,
} from "./scope";
import { BasesPropertyScopeSettingTab } from "./settings";
import type {
  BaseConfig,
  BasesControllerLike,
  BasesViewLike,
  MetadataTypeManagerLike,
  PluginSettings,
  PropertyMap,
} from "./types";

const DEFAULT_SETTINGS: PluginSettings = {
  enabled: true,
  folderFallback: true,
  shiftBypass: true,
  excludedProperties: [],
};

const MENU_GRACE_MS = 1000;
const TARGET_VIEW_TTL_MS = 15000;

function isBaseConfig(value: unknown): value is BaseConfig {
  return typeof value === "object" && value !== null;
}

export default class BasesPropertyScopePlugin extends Plugin {
  settings: PluginSettings = { ...DEFAULT_SETTINGS };

  private metadataManager: MetadataTypeManagerLike | null = null;
  private originalGetAllProperties: (() => PropertyMap) | null = null;
  private wrappedGetAllProperties: ((this: MetadataTypeManagerLike) => PropertyMap) | null = null;
  private unloaded = false;

  private activeBasePath: string | null = null;
  private activeBaseConfig: BaseConfig | null = null;
  private activeController: BasesControllerLike | null = null;
  private refreshGeneration = 0;
  private refreshTimer: number | null = null;

  private menuActiveUntil = 0;
  private bypassUntil = 0;
  private targetedBasesView: BasesViewLike | null = null;
  private targetedViewUntil = 0;
  private folderPropertyCache = new Map<string, Set<string>>();
  private baseConfigCache = new Map<string, BaseConfig>();

  async onload(): Promise<void> {
    await this.loadSettings();

    this.addSettingTab(new BasesPropertyScopeSettingTab(this.app, this));
    this.addCommand({
      id: "toggle-scoped-properties",
      name: "Toggle scoped properties",
      callback: async () => {
        this.settings.enabled = !this.settings.enabled;
        await this.saveSettings();
        new Notice(
          this.settings.enabled
            ? "Bases Property Scope: enabled"
            : "Bases Property Scope: disabled (vault-wide properties)",
        );
      },
    });

    this.registerEvent(this.app.workspace.on("active-leaf-change", this.scheduleRefresh));
    this.registerEvent(this.app.workspace.on("layout-change", this.scheduleRefresh));
    this.registerEvent(this.app.workspace.on("file-open", this.scheduleRefresh));
    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (file instanceof TFile && file.extension === "base") {
          this.baseConfigCache.delete(file.path);
        }
        if (this.activeBasePath && file.path === this.activeBasePath) {
          this.scheduleRefresh();
        }
      }),
    );

    // Keep the folder fallback and Base config caches fresh when notes move.
    const clearCaches = (): void => {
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

    const onReady = (): void => {
      this.installHook();
      this.scheduleRefresh();
    };
    if (this.app.workspace.layoutReady) {
      onReady();
    } else {
      this.app.workspace.onLayoutReady(onReady);
    }
  }

  onunload(): void {
    this.unloaded = true;
    if (this.refreshTimer !== null) {
      window.clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
    this.targetedBasesView = null;
    this.restoreHook();
  }

  async loadSettings(): Promise<void> {
    const data = (await this.loadData()) as Partial<PluginSettings> | null;
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...(data ?? {}),
      excludedProperties: Array.isArray(data?.excludedProperties)
        ? data.excludedProperties.filter((value): value is string => typeof value === "string")
        : [],
    };
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  private scheduleRefresh = (): void => {
    if (this.refreshTimer !== null) {
      window.clearTimeout(this.refreshTimer);
    }
    this.refreshTimer = window.setTimeout(() => {
      this.refreshTimer = null;
      void this.refreshActiveBase();
    }, 0);
  };

  private getMetadataTypeManager(): MetadataTypeManagerLike | null {
    const app = this.app as unknown as { metadataTypeManager?: MetadataTypeManagerLike };
    return app.metadataTypeManager ?? null;
  }

  private getActiveBasesView(): BasesViewLike | null {
    const leaf = this.app.workspace.getMostRecentLeaf();
    const view = leaf?.view as unknown as BasesViewLike | null;
    if (!view || typeof view.getViewType !== "function") return null;
    return view.getViewType() === "bases" ? view : null;
  }

  private getBasesViewForScope(): BasesViewLike | null {
    const target = this.targetedBasesView;
    if (target && Date.now() < this.targetedViewUntil && target.containerEl?.isConnected !== false) {
      return target;
    }
    return this.getActiveBasesView();
  }

  private findBasesViewForElement(target: Element): BasesViewLike | null {
    for (const leaf of this.app.workspace.getLeavesOfType("bases")) {
      const view = leaf.view as unknown as BasesViewLike;
      if (view.containerEl?.contains(target)) return view;
    }
    return null;
  }

  private async refreshActiveBase(): Promise<void> {
    const generation = ++this.refreshGeneration;
    const view = this.getActiveBasesView();
    if (!view) {
      this.activeBasePath = null;
      this.activeBaseConfig = null;
      this.activeController = null;
      return;
    }

    const controller = view.controller;
    this.activeController = controller ?? null;
    if (controller?.query) {
      this.activeBaseConfig = controller.query;
    }

    const controllerFile = controller?.currentFile;
    const file = controllerFile instanceof TFile ? controllerFile : this.app.workspace.getActiveFile();
    if (!file || file.extension !== "base") {
      this.activeBasePath = null;
      this.activeBaseConfig = null;
      return;
    }

    this.activeBasePath = file.path;
    try {
      const source = await this.app.vault.cachedRead(file);
      if (generation !== this.refreshGeneration) return;
      const config = parseYaml(source) as unknown;
      this.activeBaseConfig = isBaseConfig(config) ? config : null;
      if (this.activeBaseConfig) {
        this.baseConfigCache.set(file.path, this.activeBaseConfig);
      }
    } catch (error) {
      console.error("[bases-property-scope] Could not read base config", error);
      this.activeBaseConfig = null;
    }
  }

  private installHook(): void {
    if (this.originalGetAllProperties) return;

    const manager = this.getMetadataTypeManager();
    if (!manager) {
      console.warn("[bases-property-scope] metadataTypeManager.getAllProperties is unavailable");
      return;
    }

    const original = manager.getAllProperties.bind(manager) as () => PropertyMap;
    const wrapped = (): PropertyMap => {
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
        value: wrapped,
      });
    } catch (error) {
      console.error("[bases-property-scope] Could not install property hook", error);
      this.metadataManager = null;
      this.originalGetAllProperties = null;
      this.wrappedGetAllProperties = null;
    }
  }

  private restoreHook(): void {
    if (!this.metadataManager || !this.originalGetAllProperties) return;
    if (this.metadataManager.getAllProperties === this.wrappedGetAllProperties) {
      try {
        Object.defineProperty(this.metadataManager, "getAllProperties", {
          configurable: true,
          enumerable: false,
          writable: true,
          value: this.originalGetAllProperties,
        });
      } catch (error) {
        console.error("[bases-property-scope] Could not restore property hook", error);
      }
    }
    this.metadataManager = null;
    this.originalGetAllProperties = null;
    this.wrappedGetAllProperties = null;
  }

  private filterAllProperties(allProperties: PropertyMap): PropertyMap {
    if (!this.settings.enabled) return allProperties;
    if (!allProperties || typeof allProperties !== "object") return allProperties;
    if (Date.now() < this.bypassUntil) return allProperties;
    if (!this.isPropertyMenuContext()) return allProperties;

    const allowed = this.getAllowedPropertyNames();
    if (allowed === null) return allProperties;
    return filterPropertyMap(allProperties, allowed);
  }

  private isPropertyMenuContext(): boolean {
    if (!this.getBasesViewForScope()) return false;
    if (Date.now() < this.menuActiveUntil) return true;

    if (activeDocument.querySelector(".filter-property-select.has-focus")) return true;

    const openPropertiesMenu = activeDocument.querySelector<HTMLElement & { isShown?: () => boolean }>(
      ".bases-toolbar-properties-menu.bases-toolbar-menu",
    );
    if (openPropertiesMenu?.isShown?.()) return true;

    const propertyMenu = activeDocument.querySelector(".bases-toolbar-properties-menu");
    if (!propertyMenu) return false;
    if (propertyMenu.classList.contains("has-active-menu")) return true;
    if (propertyMenu.querySelector(".bases-toolbar-menu-container, .bases-toolbar-menu")) return true;

    const active = activeDocument.activeElement;
    return active !== null && active.closest(".bases-toolbar-properties-menu") !== null;
  }

  private getConfigForController(controller: BasesControllerLike | null): BaseConfig | null {
    const controllerFile = controller?.currentFile;
    if (controllerFile instanceof TFile) {
      const cached = this.baseConfigCache.get(controllerFile.path);
      if (cached) return cached;
    }

    if (controller?.query) {
      const query = controller.query;
      if (query.filters !== undefined || query.views !== undefined || query.properties !== undefined) {
        return query;
      }
    }

    // Only use the active Base's parsed YAML for the active controller.
    // Otherwise a split-view click could combine table B's controller with
    // table A's config.
    return controller === this.activeController ? this.activeBaseConfig : null;
  }

  private getAllowedPropertyNames(): Set<string> | null {
    const allowed = new Set<string>();

    const addFrontmatter = (file: unknown): void => {
      if (!(file instanceof TFile)) return;
      const cache = this.app.metadataCache.getFileCache(file);
      for (const key of collectFrontmatterKeys(cache?.frontmatter)) {
        allowed.add(key.toLowerCase());
      }
    };

    const view = this.getBasesViewForScope();
    const controller = view?.controller ?? this.activeController;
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
      const name = stripPropertyPrefix(raw) ?? raw.trim();
      if (name) allowed.delete(name.toLowerCase());
    }

    return hasScope ? allowed : null;
  }

  private getFolderPropertyNames(folder: string): Set<string> {
    const cached = this.folderPropertyCache.get(folder);
    if (cached) return cached;

    const names = new Set<string>();
    const root = this.app.vault.getAbstractFileByPath(folder);
    const visit = (node: unknown): void => {
      if (node instanceof TFile) {
        if (node.extension === "md") {
          const cache = this.app.metadataCache.getFileCache(node);
          for (const key of collectFrontmatterKeys(cache?.frontmatter)) {
            names.add(key);
          }
        }
        return;
      }
      if (node instanceof TFolder) {
        node.children.forEach(visit);
      }
    };
    if (root) visit(root);

    this.folderPropertyCache.set(folder, names);
    return names;
  }

  private handlePointerDown = (event: PointerEvent): void => {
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

    this.targetedBasesView = this.findBasesViewForElement(trigger) ?? this.getActiveBasesView();
    this.targetedViewUntil = Date.now() + TARGET_VIEW_TTL_MS;

    if (event.shiftKey && this.settings.shiftBypass) {
      this.bypassUntil = Date.now() + 5000;
      new Notice("Bases Property Scope: showing all properties for 5 seconds");
      return;
    }

    this.menuActiveUntil = Date.now() + MENU_GRACE_MS;
  };

  private handleClick = (event: MouseEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const trigger = target.closest(".filter-property-select, .bases-toolbar-properties-menu");
    if (!trigger) return;

    this.targetedBasesView = this.findBasesViewForElement(trigger) ?? this.targetedBasesView;
    this.targetedViewUntil = Date.now() + TARGET_VIEW_TTL_MS;
    if (!event.shiftKey) {
      this.menuActiveUntil = Date.now() + MENU_GRACE_MS;
    }
  };

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    this.menuActiveUntil = 0;
    this.bypassUntil = 0;
    this.targetedBasesView = null;
  };
}
