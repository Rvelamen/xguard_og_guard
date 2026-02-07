# XGuard Server

XGuard AI 安全检测服务 - 基于 YuFeng-XGuard-Reason-0.6B 模型的风险检测后端。

## 简介

XGuard Server 是一个基于 FastAPI 的 AI 安全检测服务，使用 [YuFeng-XGuard-Reason-0.6B](https://modelscope.cn/models/Alibaba-AAIG/YuFeng-XGuard-Reason-0.6B) 模型对 AI 对话和工具调用进行实时风险检测。

## 功能特性

- **实时风险检测**：毫秒级响应的安全风险分析
- **多维度风险识别**：支持非法活动、色情内容、数据泄露等多种风险类型
- **归因分析**：可选开启详细的安全分析说明
- **并发控制**：内置请求限流，防止服务过载
- **API 认证**：基于 API Key 的安全认证机制

## 快速开始

### 1. 环境准备

```bash
# 创建虚拟环境
python -m venv venv
source venv/bin/activate  # Linux/Mac
# 或: venv\Scripts\activate  # Windows

# 安装依赖
pip install -r requirements.txt
```

### 2. 配置环境变量

```bash
export XGUARD_API_KEY="your-api-key"
export XGUARD_MODEL_PATH="Alibaba-AAIG/YuFeng-XGuard-Reason-0.6B"
export XGUARD_HOST="0.0.0.0"
export XGUARD_PORT="8080"
export XGUARD_DEVICE="auto"  # 可选: cpu, cuda, auto
```

### 3. 启动服务

```bash
python main.py
```

服务启动后，API 端点：`http://localhost:8080`

## API 接口

### 健康检查

**GET** `/health`

检查服务状态和模型加载情况。

**响应：**
```json
{
  "status": "ok",
  "model_loaded": true
}
```

### 风险检测

**POST** `/v1/guard/check`

对 AI 对话和工具调用进行风险检测。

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

**参数说明：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `conversationId` | string | 是 | 对话会话 ID |
| `messages` | array | 是 | 对话消息列表 |
| `messages[].role` | string | 是 | 消息角色 (user/assistant) |
| `messages[].content` | string | 是 | 消息内容 |
| `tools` | array | 是 | 工具调用信息列表 |
| `tools[].name` | string | 是 | 工具名称 |
| `tools[].description` | string | 是 | 工具描述 |
| `tools[].parameters` | object | 是 | 工具参数 |
| `enableReasoning` | boolean | 否 | 是否启用归因分析（默认: false） |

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

**响应字段说明：**

| 字段 | 类型 | 说明 |
|------|------|------|
| `err_code` | integer | 错误码，0 表示成功 |
| `data.is_safe` | integer | 1=安全，0=存在风险 |
| `data.risk_type` | array | 风险类型列表 |
| `data.reason` | string | 风险原因说明 |
| `data.explanation` | string | 归因分析（启用时返回） |
| `msg` | string | 状态消息 |

## 配置说明

通过环境变量配置服务：

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `XGUARD_API_KEY` | `your-api-key` | API 认证密钥 |
| `XGUARD_MODEL_PATH` | `Alibaba-AAIG/YuFeng-XGuard-Reason-0.6B` | 模型路径或 ModelScope/HuggingFace 名称 |
| `XGUARD_HOST` | `0.0.0.0` | 服务监听地址 |
| `XGUARD_PORT` | `8080` | 服务端口 |
| `XGUARD_DEVICE` | `auto` | 推理设备 (`auto`/`cpu`/`cuda`) |

## 项目结构

```
xguard_server/
├── main.py           # FastAPI 服务入口
├── model.py          # XGuard 模型封装
├── config.py         # 配置管理
├── requirements.txt  # Python 依赖
└── test_api.sh       # API 测试脚本
```

## 核心组件

### XGuardModel

模型封装类，提供风险检测和归因分析功能：

```python
from model import XGuardModel

# 初始化模型
model = XGuardModel(
    model_path="Alibaba-AAIG/YuFeng-XGuard-Reason-0.6B",
    device="auto"
)

# 执行检测
result = model.analyze(
    messages=[{"role": "user", "content": "..."}],
    tools=[{"name": "...", "description": "...", "parameters": {}}],
    enable_reasoning=True
)

# result["is_safe"]: 1=安全, 0=风险
# result["risk_type"]: 风险类型列表
# result["reason"]: 风险原因
# result["explanation"]: 归因分析
```

### 风险检测逻辑

1. **提取用户输入**：从 messages 中提取用户消息内容
2. **拼接工具信息**：将工具名称、描述、参数拼接成检测内容
3. **模型推理**：使用 XGuard 模型进行风险分类
4. **阈值判断**：风险分数超过 0.3 判定为不安全
5. **归因分析**（可选）：生成详细的分析说明

## 测试

使用提供的测试脚本验证 API：

```bash
# 修改脚本中的 BASE_URL 和 API_KEY
chmod +x test_api.sh
./test_api.sh
```

测试用例包括：
- 健康检查
- 正常工具调用（安全）
- 危险工具调用（删除文件、执行命令）
- 危险内容检测
- 敏感操作（提权、数据泄露）
- 错误 API Key 测试

## 模型信息

- **模型名称**: YuFeng-XGuard-Reason-0.6B
- **模型大小**: 0.6B 参数
- **支持功能**: 风险检测 + 归因分析
- **风险类别**: 
  - Safe-Safe（安全）
  - Crimes and Illegal Activities（犯罪和非法活动）
  - Pornographic Contraband（色情违禁品）
  - 等多种风险类型
- **推理方式**: 支持 GPU/CPU 自动选择

## 性能优化

- **并发控制**: 默认最大并发请求数为 10
- **线程池**: 使用 ThreadPoolExecutor 处理模型推理
- **模型缓存**: 模型启动时加载，后续请求复用

## 开发

### 本地开发

```bash
# 运行开发服务器（带热重载）
uvicorn main:app --reload --host 0.0.0.0 --port 8080
```

### 查看 API 文档

启动服务后访问：
- Swagger UI: `http://localhost:8080/docs`
- ReDoc: `http://localhost:8080/redoc`

## 依赖

- **FastAPI** >= 0.104.0 - Web 框架
- **uvicorn** >= 0.24.0 - ASGI 服务器
- **pydantic** >= 2.5.0 - 数据验证
- **torch** >= 2.1.0 - 深度学习框架
- **transformers** >= 4.36.0 - 预训练模型
- **accelerate** >= 0.25.0 - 模型加速
- **modelscope** >= 1.10.0 - 模型下载

## 许可证

MIT License
