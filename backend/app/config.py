from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Annotated
from urllib.parse import urlparse

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    azure_openai_endpoint: str = Field(default="", alias="AZURE_OPENAI_ENDPOINT")
    azure_openai_api_key: str = Field(default="", alias="AZURE_OPENAI_API_KEY")
    azure_openai_deployment_name: str = Field(
        default="", alias="AZURE_OPENAI_DEPLOYMENT_NAME"
    )
    azure_openai_api_version: str = Field(
        default="2024-02-01", alias="AZURE_OPENAI_API_VERSION"
    )
    allowed_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:3000"],
        alias="ALLOWED_ORIGINS",
    )
    session_ttl_minutes: int = 30

    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[1] / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    @field_validator("allowed_origins", mode="before")
    @classmethod
    def parse_allowed_origins(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            stripped = value.strip()
            if stripped.startswith("["):
                parsed = json.loads(stripped)
                if isinstance(parsed, list):
                    return [str(origin).strip() for origin in parsed if str(origin).strip()]
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @property
    def azure_is_configured(self) -> bool:
        return all(
            [
                self.azure_openai_endpoint,
                self.azure_openai_api_key,
                self.azure_openai_deployment_name,
                self.azure_openai_api_version,
            ]
        )

    @property
    def azure_configuration_error(self) -> str | None:
        missing_fields: list[str] = []
        if not self.azure_openai_endpoint:
            missing_fields.append("AZURE_OPENAI_ENDPOINT")
        if not self.azure_openai_api_key:
            missing_fields.append("AZURE_OPENAI_API_KEY")
        if not self.azure_openai_deployment_name:
            missing_fields.append("AZURE_OPENAI_DEPLOYMENT_NAME")
        if not self.azure_openai_api_version:
            missing_fields.append("AZURE_OPENAI_API_VERSION")

        if missing_fields:
            return "Azure OpenAI is missing: " + ", ".join(missing_fields)

        parsed_endpoint = urlparse(self.azure_openai_endpoint)
        endpoint_host = parsed_endpoint.netloc.lower()

        if "your-resource.openai.azure.com" in endpoint_host:
            return (
                "AZURE_OPENAI_ENDPOINT is still using the example value. "
                "Replace it with your real Azure OpenAI resource endpoint."
            )

        if self.azure_openai_api_key == "your-key-here":
            return (
                "AZURE_OPENAI_API_KEY is still using the example value. "
                "Replace it with your real Azure OpenAI API key."
            )

        if parsed_endpoint.scheme != "https":
            return "AZURE_OPENAI_ENDPOINT must start with https://"

        valid_hosts = (
            endpoint_host.endswith("openai.azure.com")
            or endpoint_host.endswith("cognitiveservices.azure.com")
        )
        if not valid_hosts:
            return (
                "AZURE_OPENAI_ENDPOINT should be your Azure OpenAI resource endpoint, "
                "such as https://<your-resource>.openai.azure.com/ or "
                "https://<your-resource>.cognitiveservices.azure.com/."
            )

        return None


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return a cached settings instance."""

    return Settings()
