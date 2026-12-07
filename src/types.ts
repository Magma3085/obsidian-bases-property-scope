export interface BaseViewConfig {
  name?: string;
  type?: string;
  order?: string[];
  sort?: Array<{ property?: string; direction?: string }>;
  groupBy?: { property?: string; direction?: string } | null;
  filters?: unknown;
}

export interface BaseConfig {
  filters?: unknown;
  formulas?: Record<string, unknown>;
  properties?: Record<string, unknown>;
  views?: BaseViewConfig[];
}

export interface PropertyInfo {
  name: string;
  widget?: string;
}

export type PropertyMap = Record<string, PropertyInfo>;

export interface MetadataTypeManagerLike {
  getAllProperties(): PropertyMap;
}

export interface BasesControllerLike {
  results?: Map<unknown, unknown>;
  relevantProperties?: Set<string>;
  currentFile?: unknown;
  query?: BaseConfig & { file?: unknown };
  getProperties?: () => string[];
}

export interface BasesViewLike {
  getViewType?: () => string;
  controller?: BasesControllerLike;
  containerEl?: HTMLElement;
}

export interface PluginSettings {
  enabled: boolean;
  folderFallback: boolean;
  shiftBypass: boolean;
  excludedProperties: string[];
}
