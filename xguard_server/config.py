import os
from dataclasses import dataclass


@dataclass
class Config:
    api_key: str
    model_path: str
    host: str
    port: int
    device: str


def load_config() -> Config:
    return Config(
        api_key=os.getenv("XGUARD_API_KEY", "your-api-key"),
        model_path=os.getenv("XGUARD_MODEL_PATH", "Alibaba-AAIG/YuFeng-XGuard-Reason-0.6B"),
        host=os.getenv("XGUARD_HOST", "0.0.0.0"),
        port=int(os.getenv("XGUARD_PORT", "8080")),
        device=os.getenv("XGUARD_DEVICE", "auto"),
    )
