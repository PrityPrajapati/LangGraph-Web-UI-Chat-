"""LLM provider configuration and instantiation service."""

import os
from pathlib import Path
from typing import Any, Optional

from dotenv import load_dotenv
from langchain_core.language_models.chat_models import BaseChatModel
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_openai import ChatOpenAI

# Load .env from backend/ directory if present
_BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(_BACKEND_DIR / ".env")

_PLACEHOLDER_KEYS = {
    "",
    "your_google_gemini_api_key_here",
    "your_openai_api_key_here",
    "your_api_key_here",
}


class LLMConfigurationError(Exception):
    """Raised when the selected LLM provider is missing a valid API key or config."""


def _is_valid_key(value: Optional[str]) -> bool:
    return bool(value and value.strip() and value.strip() not in _PLACEHOLDER_KEYS)


def get_provider_config(
    provider_override: Optional[str] = None,
    model_override: Optional[str] = None,
) -> tuple[str, str]:
    """Return (provider, model_name) resolved from overrides or environment variables."""
    provider = (provider_override or os.getenv("LLM_PROVIDER", "gemini")).strip().lower()
    if provider not in {"gemini", "openai"}:
        raise LLMConfigurationError(
            f"Unsupported LLM_PROVIDER '{provider}'. Supported values are 'gemini' and 'openai'."
        )

    if provider == "gemini":
        model = (model_override or os.getenv("GEMINI_MODEL", "gemini-2.5-flash")).strip()
    else:
        model = (model_override or os.getenv("OPENAI_MODEL", "gpt-4o-mini")).strip()

    return provider, model


def get_llm(
    provider: Optional[str] = None,
    model: Optional[str] = None,
    temperature: float = 0.7,
    streaming: bool = True,
) -> BaseChatModel:
    """Instantiate and return the configured LangChain chat model."""
    resolved_provider, resolved_model = get_provider_config(provider, model)

    if resolved_provider == "gemini":
        api_key = os.getenv("GOOGLE_API_KEY") or os.getenv("GEMINI_API_KEY")
        if not _is_valid_key(api_key):
            raise LLMConfigurationError(
                "Google Gemini API key is missing. Set GOOGLE_API_KEY in backend/.env "
                "(see backend/.env.example) and restart the backend."
            )
        return ChatGoogleGenerativeAI(
            model=resolved_model,
            google_api_key=api_key,
            temperature=temperature,
        )

    api_key = os.getenv("OPENAI_API_KEY")
    if not _is_valid_key(api_key):
        raise LLMConfigurationError(
            "OpenAI API key is missing. Set OPENAI_API_KEY in backend/.env "
            "(see backend/.env.example) and restart the backend."
        )
    return ChatOpenAI(
        model=resolved_model,
        api_key=api_key,
        base_url=os.getenv("OPENAI_BASE_URL") or None,
        temperature=temperature,
        streaming=streaming,
    )


def get_llm_status() -> dict[str, Any]:
    """Return non-sensitive status of configured LLM providers."""
    default_provider = os.getenv("LLM_PROVIDER", "gemini").strip().lower()
    gemini_key = os.getenv("GOOGLE_API_KEY") or os.getenv("GEMINI_API_KEY")
    openai_key = os.getenv("OPENAI_API_KEY")

    gemini_configured = _is_valid_key(gemini_key)
    openai_configured = _is_valid_key(openai_key)

    active_configured = (
        gemini_configured if default_provider == "gemini" else openai_configured
    )

    return {
        "default_provider": default_provider,
        "default_model": (
            os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
            if default_provider == "gemini"
            else os.getenv("OPENAI_MODEL", "gpt-4o-mini")
        ),
        "active_configured": active_configured,
        "providers": {
            "gemini": {
                "configured": gemini_configured,
                "model": os.getenv("GEMINI_MODEL", "gemini-2.5-flash"),
            },
            "openai": {
                "configured": openai_configured,
                "model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
            },
        },
    }
