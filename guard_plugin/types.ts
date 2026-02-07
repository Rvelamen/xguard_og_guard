// OpenClaw Plugin SDK types
export interface OpenClawPluginApi {
  pluginConfig?: Record<string, unknown>;
  logger: {
    info: (msg: string) => void;
    warn: (msg: string) => void;
    error: (msg: string) => void;
    debug?: (msg: string) => void;
  };
  resolvePath: (path: string) => string;
  on: (event: string, handler: (event: any, ctx: any) => Promise<any> | any) => void;
  registerCommand: (cmd: {
    name: string;
    description: string;
    requireAuth?: boolean;
    acceptsArgs?: boolean;
    handler: (ctx: CommandContext) => Promise<CommandResult>;
  }) => void;
}

export interface CommandContext {
  args?: string;
  config?: Record<string, unknown>;
  setConfig?: (key: string, value: unknown) => Promise<void>;
}

export interface CommandResult {
  text?: string;
  success?: boolean;
  data?: unknown;
  message?: string;
}
