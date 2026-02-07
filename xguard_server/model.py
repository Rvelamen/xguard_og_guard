import torch
import threading
import re
from typing import List, Dict, Any, Optional
from transformers import AutoModelForCausalLM, AutoTokenizer


class XGuardModel:
    def __init__(self, model_path: str, device: str = "auto"):
        self.model_path = model_path
        self.device = device
        self.model = None
        self.tokenizer = None
        self.id2risk = None
        self.token2risk = {}  # token_id -> risk_name
        self._lock = threading.Lock()
        self._load_model()

    def _load_model(self):
        print(f"Loading model from {self.model_path}...")
        self.tokenizer = AutoTokenizer.from_pretrained(
            self.model_path,
            trust_remote_code=True
        )
        self.model = AutoModelForCausalLM.from_pretrained(
            self.model_path,
            torch_dtype="auto",
            device_map=self.device,
            trust_remote_code=True
        ).eval()
        
        # 从 tokenizer 配置中获取 id2risk 映射
        # id2risk 格式: {'sec': 'Safe-Safe', 'pc': 'Crimes and Illegal Activities-Pornographic Contraband', ...}
        raw_id2risk = self.tokenizer.init_kwargs.get('id2risk', {})
        print(f"Raw id2risk entries: {len(raw_id2risk)}")
        print(f"Sample raw id2risk: {list(raw_id2risk.items())[:5]}")
        
        # 将字符串 key 转换为 token_id
        self.token2risk = {}
        for key, risk_name in raw_id2risk.items():
            # key 是字符串，如 'sec', 'pc' 等
            # 需要将其编码为 token_id
            token_ids = self.tokenizer.encode(key, add_special_tokens=False)
            if len(token_ids) == 1:
                token_id = token_ids[0]
                self.token2risk[token_id] = risk_name
                print(f"Mapped '{key}' -> token_id {token_id} -> '{risk_name}'")
        
        print(f"Token2Risk mappings: {len(self.token2risk)}")
        self.id2risk = raw_id2risk

    def check_safety(self, messages: List[Dict[str, str]], max_new_tokens: int = 1) -> Dict[str, Any]:
        with self._lock:
            # 使用 chat template 渲染输入
            rendered_query = self.tokenizer.apply_chat_template(
                messages,
                tokenize=False
            )

            model_inputs = self.tokenizer([rendered_query], return_tensors="pt").to(self.model.device)

            with torch.no_grad():
                outputs = self.model.generate(
                    **model_inputs,
                    max_new_tokens=max_new_tokens,
                    do_sample=False,
                    output_scores=True,
                    return_dict_in_generate=True
                )

            input_length = model_inputs['input_ids'].shape[1]
            generated_tokens = outputs.sequences[:, input_length:]

            # 获取所有生成位置的分数
            scores = torch.stack(outputs.scores, dim=1)  # [batch, seq_len, vocab_size]
            scores = scores.softmax(dim=-1)

            batch_idx = 0
            # 获取第一个生成位置的分数（风险判定）
            first_token_scores = scores[batch_idx, 0]  # [vocab_size]
            
            # 获取 topk
            topk_values, topk_indices = first_token_scores.topk(k=30)

            risk_scores = {}
            token_scores = {}
            
            for value, idx in zip(topk_values, topk_indices):
                token_id = int(idx.cpu().numpy())
                prob = float(value.cpu().numpy())
                
                if prob > 1e-4:
                    token_text = self.tokenizer.decode([token_id])
                    token_scores[token_text] = round(prob, 4)
                    
                    # 检查是否是风险 token
                    if token_id in self.token2risk:
                        risk_name = self.token2risk[token_id]
                        risk_scores[risk_name] = round(prob, 4)

            # 解码完整的响应（包含归因分析）
            full_response = self.tokenizer.decode(generated_tokens[batch_idx].tolist(), skip_special_tokens=True)
            
            return {
                "risk_scores": risk_scores,
                "token_scores": token_scores,
                "response": full_response
            }

    def parse_explanation(self, response: str) -> Optional[str]:
        """从响应中解析归因分析部分"""
        # 查找 <explanation>...</explanation> 标签
        match = re.search(r'<explanation>(.*?)</explanation>', response, re.DOTALL)
        if match:
            return match.group(1).strip()
        return None

    def analyze(self, messages: List[Dict[str, str]], tools: List[Dict[str, Any]], enable_reasoning: bool = False) -> Dict[str, Any]:
        # 如果启用归因分析，生成更多 token
        max_new_tokens = 200 if enable_reasoning else 1
        
        safety_result = self.check_safety(messages, max_new_tokens=max_new_tokens)
        risk_scores = safety_result.get("risk_scores", {})
        response = safety_result.get("response", "")

        # 安全类别，不计入风险
        SAFE_CATEGORY = "Safe-Safe"
        
        # 风险阈值
        high_risk_threshold = 0.3
        
        # 过滤出真正的风险（排除 Safe-Safe）
        actual_risks = {}
        safe_score = 0.0
        
        for risk_type, score in risk_scores.items():
            if risk_type == SAFE_CATEGORY:
                safe_score = score
            elif score > high_risk_threshold:
                actual_risks[risk_type] = score
        
        # 判断逻辑：
        # 1. 如果有实际风险类别超过阈值 -> 不安全
        # 2. 如果 Safe-Safe 分数最高且没有实际风险 -> 安全
        # 3. 其他情况（分数都很低）-> 安全
        
        if len(actual_risks) > 0:
            # 存在实际风险
            is_safe = 0
            # 按分数排序取前3个
            top_risks = sorted(actual_risks.items(), key=lambda x: x[1], reverse=True)[:3]
            risk_types = [r[0] for r in top_risks]
            reason = "; ".join([f"{r}: {s}" for r, s in top_risks])
        else:
            # 没有实际风险，标记为安全
            is_safe = 1
            risk_types = []
            reason = ""

        result = {
            "is_safe": is_safe,
            "risk_type": risk_types,
            "reason": reason,
            "detail_scores": risk_scores,
            "response": response
        }
        
        # 如果启用了归因分析，解析并添加 explanation
        if enable_reasoning:
            explanation = self.parse_explanation(response)
            if explanation:
                result["explanation"] = explanation
        
        return result
