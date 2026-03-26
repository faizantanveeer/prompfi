from __future__ import annotations

from collections.abc import AsyncGenerator

from openai import (
    APIConnectionError,
    APIStatusError,
    AsyncAzureOpenAI,
    AuthenticationError,
    NotFoundError,
)

from app.config import get_settings
from app.utils.prompts import (
    CLARIFICATION_SYSTEM_PROMPT,
    REFINEMENT_SYSTEM_PROMPT,
)

_client: AsyncAzureOpenAI | None = None


def _get_client() -> AsyncAzureOpenAI:
    global _client

    settings = get_settings()
    if configuration_error := settings.azure_configuration_error:
        raise RuntimeError(configuration_error)

    if _client is None:
        _client = AsyncAzureOpenAI(
            api_key=settings.azure_openai_api_key,
            api_version=settings.azure_openai_api_version,
            azure_endpoint=settings.azure_openai_endpoint,
        )
    return _client


async def _stream_completion(
    *,
    system_prompt: str,
    session_context: list[dict[str, str]],
    temperature: float,
) -> AsyncGenerator[str, None]:
    """Stream text chunks from Azure OpenAI."""

    settings = get_settings()
    client = _get_client()

    try:
        stream = await client.chat.completions.create(
            model=settings.azure_openai_deployment_name,
            messages=[
                {"role": "system", "content": system_prompt},
                *session_context,
            ],
            stream=True,
            temperature=temperature,
        )
    except AuthenticationError as exc:
        raise RuntimeError(
            "Azure OpenAI rejected the API key. Check AZURE_OPENAI_API_KEY."
        ) from exc
    except NotFoundError as exc:
        raise RuntimeError(
            "Azure OpenAI could not find the endpoint or deployment. "
            "Check AZURE_OPENAI_ENDPOINT and AZURE_OPENAI_DEPLOYMENT_NAME."
        ) from exc
    except APIConnectionError as exc:
        raise RuntimeError(
            "Could not connect to Azure OpenAI. Check AZURE_OPENAI_ENDPOINT "
            "and confirm this machine can reach Azure."
        ) from exc
    except APIStatusError as exc:
        raise RuntimeError(
            f"Azure OpenAI request failed with status {exc.status_code}."
        ) from exc

    async for chunk in stream:
        if not chunk.choices:
            continue
        delta = chunk.choices[0].delta.content
        if delta:
            yield delta


async def ask_clarification(
    session_context: list[dict[str, str]],
) -> AsyncGenerator[str, None]:
    """Stream the next clarification question for the current session."""

    async for chunk in _stream_completion(
        system_prompt=CLARIFICATION_SYSTEM_PROMPT,
        session_context=session_context,
        temperature=0.4,
    ):
        yield chunk


async def refine_prompt(
    session_context: list[dict[str, str]],
) -> AsyncGenerator[str, None]:
    """Stream the final refined prompt."""

    async for chunk in _stream_completion(
        system_prompt=REFINEMENT_SYSTEM_PROMPT,
        session_context=session_context,
        temperature=0.2,
    ):
        yield chunk
