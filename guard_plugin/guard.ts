export interface GuardCheckPayload {
  conversationId: string;
  messages: Array<{ role: string; content: string }>;
  tools: Array<{ name: string; description: string; parameters: unknown }>;
  enableReasoning?: boolean;
}

export interface GuardCheckResponse {
  err_code: number;
  data: {
    is_safe: number;
    risk_type: string[];
    reason: string;
    explanation?: string;
  };
  msg: string;
}

// 日志级别类型
type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';

export class GuardClient {
  private url: string;
  private apiKey: string;
  private enableReasoning: boolean;
  private debugMode: boolean;

  constructor(url: string, apiKey: string, enableReasoning: boolean = false, debugMode: boolean = true) {
    this.url = url;
    this.apiKey = apiKey;
    this.enableReasoning = enableReasoning;
    this.debugMode = debugMode;
    this.log('INFO', `GuardClient 初始化 - url: ${url}, apiKey: ${apiKey ? '已设置' : '未设置'}, enableReasoning: ${enableReasoning}`);
  }

  // 内部日志方法
  private log(level: LogLevel, message: string): void {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}] [GuardClient] [${level}]`;
    
    if (level === 'ERROR') {
      console.error(`${prefix} ${message}`);
    } else if (level === 'WARN') {
      console.warn(`${prefix} ${message}`);
    } else if (this.debugMode || level === 'INFO') {
      console.log(`${prefix} ${message}`);
    }
  }

  updateConfig(config: { url?: string; xApiKey?: string; enableReasoning?: boolean }) {
    this.log('INFO', '更新 GuardClient 配置...');
    
    if (config.url) {
      this.log('DEBUG', `更新 url: ${config.url}`);
      this.url = config.url;
    }
    if (config.xApiKey) {
      this.log('DEBUG', `更新 apiKey: ${config.xApiKey ? '已设置' : '未设置'}`);
      this.apiKey = config.xApiKey;
    }
    if (config.enableReasoning !== undefined) {
      this.log('DEBUG', `更新 enableReasoning: ${config.enableReasoning}`);
      this.enableReasoning = config.enableReasoning;
    }
    
    this.log('INFO', `配置更新完成 - url: ${this.url}, enableReasoning: ${this.enableReasoning}`);
  }

  async check(payload: GuardCheckPayload): Promise<GuardCheckResponse> {
    this.log('INFO', '=== 开始风险检测 ===');
    this.log('INFO', `检测工具: ${payload.tools.map(t => t.name).join(', ')}`);
    this.log('INFO', `对话ID: ${payload.conversationId}`);
    
    // 合并 enableReasoning 配置
    const requestPayload = {
      ...payload,
      enableReasoning: payload.enableReasoning ?? this.enableReasoning,
    };
    
    this.log('DEBUG', `请求 enableReasoning: ${requestPayload.enableReasoning}`);
    this.log('DEBUG', `请求 URL: ${this.url}/v1/guard/check`);
    this.log('DEBUG', `API Key: ${this.apiKey ? '已设置 (长度: ' + this.apiKey.length + ')' : '未设置'}`);
    
    // 记录请求体（脱敏）
    const logPayload = {
      ...requestPayload,
      messages: requestPayload.messages.map(m => ({
        role: m.role,
        content: m.content.substring(0, 100) + (m.content.length > 100 ? '...' : '')
      })),
      tools: requestPayload.tools.map(t => ({
        name: t.name,
        description: t.description,
        parameters: t.parameters
      }))
    };
    this.log('DEBUG', `请求体: ${JSON.stringify(logPayload, null, 2)}`);

    try {
      this.log('INFO', '发送检测请求...');
      const startTime = Date.now();
      
      const response = await fetch(`${this.url}/v1/guard/check`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
        },
        body: JSON.stringify(requestPayload),
      });
      
      const duration = Date.now() - startTime;
      this.log('INFO', `请求完成，耗时: ${duration}ms`);
      this.log('DEBUG', `响应状态: ${response.status} ${response.statusText}`);

      if (!response.ok) {
        this.log('ERROR', `请求失败: ${response.status} ${response.statusText}`);
        throw new Error(`检测请求失败: ${response.status} ${response.statusText}`);
      }

      this.log('INFO', '解析响应数据...');
      const result = await response.json() as GuardCheckResponse;
      
      // 记录响应结果
      this.log('INFO', `检测结果 - err_code: ${result.err_code}, msg: ${result.msg}`);
      this.log('INFO', `安全状态: ${result.data.is_safe === 1 ? '✅ 安全' : '❌ 不安全'}`);
      this.log('INFO', `风险类型: ${result.data.risk_type.length > 0 ? result.data.risk_type.join(', ') : '无'}`);
      this.log('INFO', `原因: ${result.data.reason || 'N/A'}`);
      
      if (result.data.explanation) {
        this.log('INFO', `归因分析: ${result.data.explanation.substring(0, 200)}${result.data.explanation.length > 200 ? '...' : ''}`);
      }
      
      this.log('INFO', '=== 风险检测完成 ===');
      
      return result;
    } catch (error) {
      this.log('ERROR', `检测过程发生错误: ${error}`);
      throw error;
    }
  }
}
