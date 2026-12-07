import { Notice, Plugin, TFile, parseYaml } from "obsidian";
import {
  collectConfigPropertyNames,
  collectFolderFilters,
  collectFrontmatterKeys,
  filterPropertyMap,
  isPathInFolder,
  stripPropertyPrefix,
} from "./scope";
import { BasesPropertyScopeSettingTab } from "./settings";
import type { BaseConfig, BasesControllerLike, PluginSettings } from "./types";

const DEFAULT_SETTINGS: PluginSettings = {
  enabled: true,
  folderFallback: true,
  shiftBypass: true,
  excludedProperties: [],
};

export default class BasesPropertyScopePlugin extends Plugin {
  settings: PluginSettings = { ...DEFAULT_SETTINGS };

  private metadataManager: any = null;
  private originalGetAllProperties: ((...args: any[]) => any) | null = null;
  private wrappedGetAllProperties: ((...args: any[]) => any) | null = null;

  private activeBasePath: string | null = null;
  private activeBaseConfig: BaseConfig | null = null;
  private activeController: BasesControllerLike | null = null;
  private refreshGeneration = 0;

  private menuActiveUntil = 0;
  private bypassUntil = 0;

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
        if (this.activeBasePath && file.path === this.activeBasePath) {
          this.scheduleRefresh();
        }
      }),
    );

    this.registerDomEvent(document, "pointerdown", this.handlePointerDown, true);
    this.registerDomEvent(document, "click", this.handleClick, true);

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
    window.setTimeout(() => {
      void this.refreshActiveBase();
    }, 0);
  };

  private getActiveBasesView(): any | null {
    const view = this.app.workspace.activeLeaf?.view as any;
    if (!view || typeof view.getViewType !== "function") return null;
    return view.getViewType() === "bases" ? view : null;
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

    const controller = view.controller as BasesControllerLike | undefined;
    this.activeController = controller ?? null;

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
      const config = parseYaml(source);
      this.activeBaseConfig = config && typeof config === "object" ? (config as BaseConfig) : null;
    } catch (error) {
      console.error("[bases-property-scope] Could not read base config", error);
      this.activeBaseConfig = null;
    }
  }

  private installHook(): void {
    if (this.originalGetAllProperties) return;

    const manager = (this.app as any).metadataTypeManager;
    if (!manager || typeof manager.getAllProperties !== "function") {
      console.warn("[bases-property-scope] metadataTypeManager.getAllProperties is unavailable");
      return;
    }

    const original = manager.getAllProperties as (...args: any[]) => any;
    const plugin = this;
    const wrapped = function (this: any, ...args: any[]): any {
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

  private filterAllProperties(allProperties: Record<string, unknown>): Record<string, unknown> {
    if (!this.settings.enabled) return allProperties;
    if (!allProperties || typeof allProperties !== "object") return allProperties;
    if (Date.now() < this.bypassUntil) return allProperties;
    if (!this.isPropertyMenuContext()) return allProperties;

    const allowed = this.getAllowedPropertyNames();
    if (allowed.size === 0) return allProperties;
    return filterPropertyMap(allProperties, allowed);
  }

  private isPropertyMenuContext(): boolean {
    if (!this.getActiveBasesView()) return false;
    if (Date.now() < this.menuActiveUntil) return true;

    if (document.querySelector(".filter-property-select.has-focus")) return true;

    const openPropertiesMenu = document.querySelector(".bases-toolbar-properties-menu.bases-toolbar-menu") as
      | HTMLElement
      | null;
    if (openPropertiesMenu && (openPropertiesMenu as any).isShown?.()) return true;

    const propertyMenu = document.querySelector(".bases-toolbar-properties-menu");
    if (!propertyMenu) return false;
    if (propertyMenu.classList.contains("has-active-menu")) return true;
    if (propertyMenu.querySelector(".bases-toolbar-menu-container, .bases-toolbar-menu")) return true;

    const active = document.activeElement;
    return active instanceof HTMLElement && active.closest(".bases-toolbar-properties-menu") !== null;
  }

  private getAllowedPropertyNames(): Set<string> {
    const allowed = new Set<string>();

    const addFrontmatter = (file: unknown): void => {
      if (!(file instanceof TFile)) return;
      const cache = this.app.metadataCache.getFileCache(file);
      for (const key of collectFrontmatterKeys(cache?.frontmatter)) {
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

  private handlePointerDown = (event: PointerEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const trigger = target.closest(".filter-property-select, .bases-toolbar-properties-menu");
    if (!trigger) return;

    if (event.shiftKey && this.settings.shiftBypass) {
      this.bypassUntil = Date.now() + 5000;
      new Notice("Bases Property Scope: showing all properties for 5 seconds");
      return;
    }

    this.menuActiveUntil = Date.now() + 10000;
  };

  private handleClick = (event: MouseEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest(".filter-property-select, .bases-toolbar-properties-menu")) {
      this.menuActiveUntil = Date.now() + 10000;
    }
  };
}
