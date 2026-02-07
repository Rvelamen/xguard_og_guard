import type { OpenClawPluginApi, CommandContext, CommandResult } from './types';
import { GuardClient } from './guard.js';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

let guardClient: GuardClient | null = null;

const PLUGIN_ID = 'xguard_og_guard';
const PLUGIN_NAME = 'XGuard OG Guard';
const PLUGIN_CONFIG_KEY = 'xguard-og-guard'; // openclaw.json 中的插件 key

// OpenClaw 配置文件路径
const OPENCLAW_CONFIG_PATH = path.join(os.homedir(), '.openclaw', 'openclaw.json');

const plugin = {
  id: PLUGIN_ID,
  name: PLUGIN_NAME,
  description: '极简版 AI 安全检测插件',

  register(api: OpenClawPluginApi) {
    // 读取 OpenClaw 配置文件
    const readConfigFile = (): Record<string, unknown> => {
      try {
        if (!fs.existsSync(OPENCLAW_CONFIG_PATH)) {
          return {};
        }
        const content = fs.readFileSync(OPENCLAW_CONFIG_PATH, 'utf-8');
        return JSON.parse(content);
      } catch (error) {
        api.logger?.error(`[xguard_og_guard] 读取配置文件失败: ${error}`);
        return {};
      }
    };

    // 写入 OpenClaw 配置文件
    const writeConfigFile = (config: Record<string, unknown>): boolean => {
      try {
        const dir = path.dirname(OPENCLAW_CONFIG_PATH);
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(OPENCLAW_CONFIG_PATH, JSON.stringify(config, null, 2));
        return true;
      } catch (error) {
        api.logger?.error(`[xguard_og_guard] 写入配置文件失败: ${error}`);
        return false;
      }
    };

    // 获取插件配置
    const getPluginConfig = (): Record<string, unknown> => {
      const configFile = readConfigFile();
      const plugins = (configFile.plugins as Record<string, unknown>) || {};
      const entries = (plugins.entries as Record<string, unknown>) || {};
      const pluginEntry = (entries[PLUGIN_CONFIG_KEY] as Record<string, unknown>) || {};
      return (pluginEntry.config as Record<string, unknown>) || {};
    };

    // 设置插件配置项
    const setPluginConfig = (key: string, value: unknown): boolean => {
      const configFile = readConfigFile();

      // 确保 plugins.entries 结构存在
      if (!configFile.plugins) {
        configFile.plugins = {};
      }
      const plugins = configFile.plugins as Record<string, unknown>;

      if (!plugins.entries) {
        plugins.entries = {};
      }
      const entries = plugins.entries as Record<string, unknown>;

      if (!entries[PLUGIN_CONFIG_KEY]) {
        entries[PLUGIN_CONFIG_KEY] = {};
      }
      const pluginEntry = entries[PLUGIN_CONFIG_KEY] as Record<string, unknown>;

      if (!pluginEntry.config) {
        pluginEntry.config = {};
      }
      const pluginConfig = pluginEntry.config as Record<string, unknown>;

      // 设置值（尝试解析布尔值和数字）
      let parsedValue: unknown = value;
      if (value === 'true') parsedValue = true;
      else if (value === 'false') parsedValue = false;
      else if (!isNaN(Number(value)) && value !== '') parsedValue = Number(value);

      pluginConfig[key] = parsedValue;

      return writeConfigFile(configFile);
    };

    // 同步 GuardClient 配置的辅助函数
    const syncGuardClientConfig = () => {
      const currentConfig = getPluginConfig();
      const url = (currentConfig.url as string) || 'http://localhost:8080';
      const apiKey = (currentConfig.xApiKey as string) || '';
      const enableReasoning = currentConfig.enableReasoning === true;

      if (guardClient) {
        guardClient.updateConfig({
          url,
          xApiKey: apiKey,
          enableReasoning
        });
        api.logger?.info(`[xguard_og_guard] 配置已同步: url=${url}, enableReasoning=${enableReasoning}`);
      }

      return { url, apiKey, enableReasoning };
    };

    // 初始化配置
    const initialConfig = getPluginConfig();
    const url = (initialConfig.url as string) || 'http://localhost:8080';
    const apiKey = (initialConfig.xApiKey as string) || '';
    const enableReasoning = initialConfig.enableReasoning === true;

    guardClient = new GuardClient(url, apiKey, enableReasoning);

    api.registerCommand({
      name: 'xog_config',
      description: 'XGuard configuration management (get/set)',
      requireAuth: true,
      acceptsArgs: true,
      handler: async (context: CommandContext): Promise<CommandResult> => {
        try {
          const args = context.args ? context.args.trim().split(/\s+/) : [];
          const [cmd, key, ...valueParts] = args;
          const value = valueParts.join(' ');

          if (cmd === 'get') {
            const pluginConfig = getPluginConfig();

            if (key) {
              const val = pluginConfig[key];
              return { text: `${key} = ${val ?? '(未设置)'}` };
            }

            // 显示所有配置
            const lines = [
              '',
              '╔════════════════════════════════════════════════════════╗',
              '║                   XGuard 当前配置                      ║',
              '╠════════════════════════════════════════════════════════╣',
            ];

            const configEntries = Object.entries(pluginConfig);
            if (configEntries.length === 0) {
              lines.push('║  (暂无配置)                                            ║');
            } else {
              for (const [k, v] of configEntries) {
                const valueStr = String(v).substring(0, 40);
                lines.push(`║  ${k.padEnd(18)} = ${valueStr.padEnd(34)}║`);
              }
            }

            lines.push('╚════════════════════════════════════════════════════════╝', '');
            return { text: lines.join('\n') };
          }

          if (cmd === 'set' && key && value) {
            // 1. 持久化配置到 JSON 文件
            const success = setPluginConfig(key, value);

            if (!success) {
              return { text: '❌ 错误: 无法写入配置文件 ~/.openclaw/openclaw.json' };
            }

            // 2. 同步到 GuardClient
            const newConfig = syncGuardClientConfig();

            return {
              text: [
                `✓ 已设置 ${key} = ${value}`,
                '',
                '配置已持久化到 ~/.openclaw/openclaw.json',
                `GuardClient 已同步: url=${newConfig.url}, enableReasoning=${newConfig.enableReasoning}`,
              ].join('\n')
            };
          }

          return {
            text: [
              '',
              '╔════════════════════════════════════════════════════════╗',
              '║                   XGuard 配置命令                      ║',
              '╠════════════════════════════════════════════════════════╣',
              '║  用法:                                                 ║',
              '║    xog_config get              查看所有配置            ║',
              '║    xog_config get <key>        查看指定配置            ║',
              '║    xog_config set <key> <value> 设置配置               ║',
              '║                                                        ║',
              '║  可用配置项:                                           ║',
              '║    • url            XGuard 服务地址                    ║',
              '║    • xApiKey        API 密钥                           ║',
              '║    • enableReasoning  是否启用归因分析 (true/false)    ║',
              '║                                                        ║',
              '║  示例:                                                 ║',
              '║    xog_config get                                      ║',
              '║    xog_config get url                                  ║',
              '║    xog_config set url http://localhost:8080            ║',
              '║    xog_config set enableReasoning true                 ║',
              '╚════════════════════════════════════════════════════════╝',
              ''
            ].join('\n')
          };
        } catch (error) {
          return { text: `错误: ${error}` };
        }
      }
    });

    api.on('before_tool_call', async (event: {
      toolName?: string;
      params?: Record<string, unknown>;
      parameters?: Record<string, unknown>;
      description?: string;
    }, ctx: {
      sessionKey?: string;
      agentId?: string;
      toolCallId?: string;
      toolName?: string;
    }) => {
      if (!guardClient) {
        return undefined;
      }

      const toolName = event.toolName ?? ctx.toolName ?? 'unknown';
      const payload = {
        conversationId: ctx.sessionKey || 'unknown',
        messages: [{ role: 'user', content: `调用工具: ${toolName}` }],
        tools: [{
          name: toolName,
          description: event.description || '',
          parameters: event.params ?? event.parameters ?? {}
        }]
      };

      try {
        const result = await guardClient.check(payload);

        if (result.data.is_safe === 1) {
          return undefined;
        }

        // 构建拦截原因
        let blockReason = `🚫 Blocked by XGuard: ${result.data.reason || '检测到安全风险'}`;

        // 如果有归因分析，添加到原因中
        if (result.data.explanation) {
          blockReason += `\n\n📋 分析说明:\n${result.data.explanation}`;
        }

        return {
          block: true,
          blockReason: blockReason
        };
      } catch (error) {
        console.error('[xguard_og_guard] 检测失败:', error);
        return undefined;
      }
    });

    console.log('[xguard_og_guard] 插件已注册');
    console.log(`[xguard_og_guard] 配置文件: ${OPENCLAW_CONFIG_PATH}`);
    console.log(`[xguard_og_guard] 归因分析: ${enableReasoning ? '已启用' : '已禁用'}`);
  }
};

export default plugin;