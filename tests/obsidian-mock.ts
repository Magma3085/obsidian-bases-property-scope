/** Minimal Obsidian runtime mock used by unit/integration tests. */
export class Plugin {
  app: any;

  constructor(app: any) {
    this.app = app;
  }

  async loadData(): Promise<unknown> {
    return null;
  }

  async saveData(_data: unknown): Promise<void> {
    // no-op
  }

  addSettingTab(_tab: unknown): void {
    // no-op
  }

  addCommand(_command: unknown): void {
    // no-op
  }

  registerEvent(_ref: unknown): void {
    // no-op
  }

  registerDomEvent(_el: unknown, _type: string, _callback: unknown, _options?: unknown): void {
    // no-op
  }

  registerInterval(_id: number): number {
    return 0;
  }
}

export class Notice {
  constructor(_message: string) {
    // no-op
  }
}

export class TFile {
  path: string;
  extension: string;

  constructor(path: string) {
    this.path = path;
    this.extension = path.split(".").pop() ?? "";
  }
}

export class TFolder {
  path: string;
  children: any[];

  constructor(path: string, children: any[] = []) {
    this.path = path;
    this.children = children;
  }
}

export class PluginSettingTab {
  app: any;
  plugin: any;
  containerEl: any;

  constructor(app: any, plugin: any) {
    this.app = app;
    this.plugin = plugin;
    this.containerEl = {};
  }
}

export class Setting {
  constructor(_containerEl: unknown) {
    // no-op
  }

  setName(_name: string): this {
    return this;
  }

  setDesc(_desc: string): this {
    return this;
  }

  addToggle(_callback: (toggle: any) => void): this {
    return this;
  }

  addText(_callback: (text: any) => void): this {
    return this;
  }
}

/** Test configs are JSON strings; JSON is valid YAML. */
export function parseYaml(yaml: string): unknown {
  return JSON.parse(yaml);
}
