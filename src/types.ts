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

export interface BasesControllerLike {
  results?: Map<unknown, unknown>;
  relevantProperties?: Set<string>;
  currentFile?: unknown;
  query?: {
    file?: unknown;
    filters?: unknown;
    formulas?: Record<string, unknown>;
    views?: BaseViewConfig[];
  };
  getProperties?: () => string[];
}

export interface PluginSettings {
  enabled: boolean;
  folderFallback: boolean;
  shiftBypass: boolean;
  excludedProperties: string[];
}
