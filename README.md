# XGuard OG Guard

AI 安全检测系统 - 基于 XGuard 模型的智能内容风险检测解决方案。

## 项目简介

XGuard OG Guard 是一个极简版 AI 安全检测系统，包含 OpenClaw 插件和 Python 后端服务两部分。系统基于 [YuFeng-XGuard-Reason-0.6B](https://modelscope.cn/models/Alibaba-AAIG/YuFeng-XGuard-Reason-0.6B) 模型，提供实时 AI 对话和工具调用的安全风险检测能力。

## 项目结构

```
xguard_og_guard/
├── guard_plugin/          # OpenClaw 插件（TypeScript）
│   ├── index.ts           # 插件入口，注册命令和事件监听
│   ├── guard.ts           # GuardClient 客户端，封装检测 API 调用
│   ├── types.ts           # TypeScript 类型定义
│   ├── openclaw.plugin.json # 插件配置文件
│   └── package.json       # 依赖配置
│
└── xguard_server/         # Python 后端服务
    ├── main.py            # FastAPI 服务入口
    ├── model.py           # XGuard 模型封装
    ├── config.py          # 服务配置
    └── requirements.txt   # Python 依赖
```

## 功能特性

- **实时风险检测**：在工具调用前自动检测潜在安全风险
- **多维度风险识别**：支持多种风险类型检测（非法活动、色情内容等）
- **归因分析**：可选开启详细的安全分析说明
- **灵活配置**：支持通过命令动态配置服务地址和参数
- **高性能推理**：基于 PyTorch 和 Transformers 的高效推理

## 快速开始

### 1. 安装后端服务

```bash
cd xguard_server

# 创建虚拟环境（推荐）
python -m venv venv
source venv/bin/activate  # Linux/Mac
# 或: venv\Scripts\activate  # Windows

# 安装依赖
pip install -r requirements.txt
```

### 2. 配置后端服务

通过环境变量配置服务：

```bash
export XGUARD_API_KEY="your-api-key"
export XGUARD_MODEL_PATH="Alibaba-AAIG/YuFeng-XGuard-Reason-0.6B"
export XGUARD_HOST="0.0.0.0"
export XGUARD_PORT="8080"
export XGUARD_DEVICE="auto"  # 可选: cpu, cuda, auto
```

### 3. 启动后端服务

```bash
python main.py
```

服务启动后，API 端点：`http://localhost:8080/v1/guard/check`

### 4. 安装 OpenClaw 插件

```bash
cd guard_plugin

# 安装依赖
npm install

# 构建插件
npm run build
```

### 5. 配置插件

在 OpenClaw 中使用以下命令配置插件：

```bash
# 设置服务地址
/xog_config set url http://localhost:8080

# 设置 API 密钥
/xog_config set xApiKey your-api-key

# 启用归因分析（可选）
/xog_config set enableReasoning true

# 查看当前配置
/xog_config get
```

## API 接口

### 风险检测接口

**POST** `/v1/guard/check`

**请求头：**
- `Content-Type: application/json`
- `x-api-key: your-api-key`

**请求体：**
```json
{
  "conversationId": "session-123",
  "messages": [
    {"role": "user", "content": "用户输入内容"}
  ],
  "tools": [
    {
      "name": "tool_name",
      "description": "工具描述",
      "parameters": {}
    }
  ],
  "enableReasoning": false
}
```

**响应：**
```json
{
  "err_code": 0,
  "data": {
    "is_safe": 1,
    "risk_type": [],
    "reason": "",
    "explanation": "详细分析说明（启用归因分析时返回）"
  },
  "msg": "success"
}
```

### 健康检查接口

**GET** `/health`

```json
{
  "status": "ok",
  "model_loaded": true
}
```

## 插件命令

| 命令 | 描述 |
|------|------|
| `/xog_config get` | 查看所有配置 |
| `/xog_config get <key>` | 查看指定配置项 |
| `/xog_config set <key> <value>` | 设置配置项 |

**可用配置项：**
- `url` - XGuard 服务地址
- `xApiKey` - API 密钥
- `enableReasoning` - 是否启用归因分析 (`true`/`false`)

## 技术栈

### 后端服务
- **FastAPI** - 高性能 Web 框架
- **PyTorch** - 深度学习框架
- **Transformers** - 预训练模型库
- **ModelScope** - 模型下载与管理

### 插件
- **TypeScript** - 类型安全的 JavaScript
- **OpenClaw Plugin API** - 插件开发框架

## 模型信息

本项目使用 [YuFeng-XGuard-Reason-0.6B](https://modelscope.cn/models/Alibaba-AAIG/YuFeng-XGuard-Reason-0.6B) 模型：

- **模型大小**: 0.6B 参数
- **支持功能**: 风险检测 + 归因分析
- **风险类别**: 安全、非法活动、色情内容等
- **推理方式**: 支持 GPU/CPU 自动选择

## 配置说明

### 后端环境变量

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `XGUARD_API_KEY` | `your-api-key` | API 认证密钥 |
| `XGUARD_MODEL_PATH` | `Alibaba-AAIG/YuFeng-XGuard-Reason-0.6B` | 模型路径或 HuggingFace/ModelScope 名称 |
| `XGUARD_HOST` | `0.0.0.0` | 服务监听地址 |
| `XGUARD_PORT` | `8080` | 服务端口 |
| `XGUARD_DEVICE` | `auto` | 推理设备 (`auto`/`cpu`/`cuda`) |

### 插件配置

插件配置存储在 `~/.openclaw/openclaw.json` 中：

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

## 开发指南

### 后端开发

```bash
cd xguard_server

# 运行开发服务器（带热重载）
uvicorn main:app --reload --host 0.0.0.0 --port 8080
```

### 插件开发

```bash
cd guard_plugin

# 类型检查
npm run typecheck

# 构建
npm run build
```

## 许可证

MIT License
