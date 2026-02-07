# XGuard OG Guard Plugin

OpenClaw 插件 - AI 安全检测客户端

## 简介

本插件是 XGuard OG Guard 系统的 OpenClaw 客户端插件，提供 AI 对话和工具调用的实时安全风险检测能力。

## 功能特性

- **实时拦截**：在工具调用前自动进行风险检测
- **灵活配置**：支持动态配置服务地址、API 密钥等参数
- **归因分析**：可选开启详细的安全分析说明
- **持久化配置**：配置自动保存到 `~/.openclaw/openclaw.json`

## 安装

```bash
# 安装依赖
npm install

# 构建插件
npm run build

# 类型检查
npm run typecheck
```

## 配置

使用以下命令配置插件：

```bash
# 设置服务地址
/xog_config set url http://localhost:8080

# 设置 API 密钥
/xog_config set xApiKey your-api-key

# 启用归因分析
/xog_config set enableReasoning true

# 查看所有配置
/xog_config get

# 查看指定配置
/xog_config get url
```

## 命令说明

| 命令 | 用法 | 描述 |
|------|------|------|
| `xog_config` | `xog_config get` | 查看所有配置 |
| `xog_config` | `xog_config get <key>` | 查看指定配置项 |
| `xog_config` | `xog_config set <key> <value>` | 设置配置项 |

### 可用配置项

- **url** - XGuard 服务地址（默认: `http://localhost:8080`）
- **xApiKey** - API 认证密钥
- **enableReasoning** - 是否启用归因分析（默认: `false`）

## 工作原理

插件通过监听 `before_tool_call` 事件，在工具调用前将工具信息发送到 XGuard 服务进行风险检测：

1. 用户触发工具调用
2. 插件拦截工具调用事件
3. 将对话内容和工具信息发送到检测服务
4. 根据检测结果决定是否放行或拦截

### 拦截响应示例

当检测到风险时，插件会阻止工具调用并返回拦截原因：

```
🚫 Blocked by XGuard: Crimes and Illegal Activities-Pornographic Contraband: 0.85

📋 分析说明:
检测到用户请求涉及非法内容，已被拦截。
```

## 配置文件

插件配置存储在 `~/.openclaw/openclaw.json`：

```json
{
  "plugins": {
    "entries": {
      "xguard-og-guard": {
        "config": {
          "url": "http://localhost:8080",
          "xApiKey": "your-api-key",
          "enableReasoning": true
        }
      }
    }
  }
}
```

## 项目结构

```
guard_plugin/
├── index.ts              # 插件入口，注册命令和事件监听
├── guard.ts              # GuardClient 客户端，封装检测 API
├── types.ts              # TypeScript 类型定义
├── openclaw.plugin.json  # 插件配置文件
├── package.json          # 依赖配置
└── tsconfig.json         # TypeScript 配置
```

## 核心组件

### GuardClient

封装了与 XGuard 服务的 HTTP 通信：

```typescript
const client = new GuardClient(url, apiKey, enableReasoning);

// 执行风险检测
const result = await client.check({
  conversationId: 'session-123',
  messages: [{ role: 'user', content: '...' }],
  tools: [{ name: '...', description: '...', parameters: {} }]
});

// result.data.is_safe: 1=安全, 0=风险
// result.data.risk_type: 风险类型列表
// result.data.reason: 风险原因
// result.data.explanation: 归因分析（启用时）
```

## 开发

### 本地开发

```bash
# 安装依赖
npm install

# 类型检查
npm run typecheck

# 构建
npm run build
```

### 调试模式

`GuardClient` 默认启用调试模式，会在控制台输出详细日志：

```
[2024-01-15T10:30:00.000Z] [GuardClient] [INFO] === 开始风险检测 ===
[2024-01-15T10:30:00.001Z] [GuardClient] [INFO] 检测工具: tool_name
[2024-01-15T10:30:00.100Z] [GuardClient] [INFO] 安全状态: ✅ 安全
```

## 依赖

- `openclaw` - OpenClaw 插件 API（peer dependency）
- `typescript` - TypeScript 编译器
- `@types/node` - Node.js 类型定义

## 许可证

MIT License
