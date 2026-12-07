import { App, PluginSettingTab, Setting } from "obsidian";
import type BasesPropertyScopePlugin from "./main";

export class BasesPropertyScopeSettingTab extends PluginSettingTab {
  private readonly scopedPlugin: BasesPropertyScopePlugin;

  constructor(app: App, plugin: BasesPropertyScopePlugin) {
    super(app, plugin);
    this.scopedPlugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl).setName("Bases Property Scope").setHeading();
    containerEl.createEl("p", {
      text: "Native Bases lists every property in the vault. This plugin narrows the filter and property menus to properties that belong to the active base.",
    });

    new Setting(containerEl)
      .setName("Enable scoped property picker")
      .setDesc("When disabled, Obsidian's original vault-wide property list is used.")
      .addToggle((toggle) =>
        toggle.setValue(this.scopedPlugin.settings.enabled).onChange(async (value) => {
          this.scopedPlugin.settings.enabled = value;
          await this.scopedPlugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName("Use folder fallback")
      .setDesc(
        "Also include properties from notes inside folders referenced by file.inFolder(...). This keeps properties available when the current view is filtered to a small result set.",
      )
      .addToggle((toggle) =>
        toggle.setValue(this.scopedPlugin.settings.folderFallback).onChange(async (value) => {
          this.scopedPlugin.settings.folderFallback = value;
          await this.scopedPlugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName("Shift-click for all properties")
      .setDesc("Hold Shift while opening a Bases property menu to temporarily show the full vault-wide list.")
      .addToggle((toggle) =>
        toggle.setValue(this.scopedPlugin.settings.shiftBypass).onChange(async (value) => {
          this.scopedPlugin.settings.shiftBypass = value;
          await this.scopedPlugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName("Excluded properties")
      .setDesc("Comma-separated property names that should never appear in the scoped menus. Example: tags, aliases")
      .addText((text) =>
        text
          .setPlaceholder("tags, aliases")
          .setValue(this.scopedPlugin.settings.excludedProperties.join(", "))
          .onChange(async (value) => {
            this.scopedPlugin.settings.excludedProperties = value
              .split(",")
              .map((part) => part.trim())
              .filter(Boolean);
            await this.scopedPlugin.saveSettings();
          }),
      );
  }
}
