from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    app_name = "CareerOS AI Service"
    app_env = "dev"
    
    gemini_api_key: str
    gemini_model: str = "gemini-3.1-flash-lite"
    
    internal_jwt_secret: str
    internal_jwt_issuer: str = "careeros-api"
    internal_jwt_audience: str = "careeros-api"
    
    max_concurrent_request: int = 32
    max_output_tokens: int = 10_000
    max_context_chars: int = 16_000
    llm_timeout_seconds: int = 300
    
    model_config = SettingsConfigDict(
        env_file='.env',
        extra="ignore"
    )
    
settings = Settings()