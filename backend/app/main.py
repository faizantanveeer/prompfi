from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers.session import router as session_router
from app.routers.ws import router as ws_router
from app.services.session_manager import session_manager

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    cleanup_task = asyncio.create_task(session_manager.periodic_cleanup())
    try:
        yield
    finally:
        cleanup_task.cancel()
        with suppress(asyncio.CancelledError):
            await cleanup_task


app = FastAPI(
    title="Prompfi API",
    version="0.1.0",
    lifespan=lifespan,
    description="Prompt refinement API powered by FastAPI and Azure OpenAI.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# TODO: Add slowapi middleware here when request quotas are finalized.
# TODO: Insert JWT/auth middleware here for paid tier access control.

app.include_router(session_router)
app.include_router(ws_router)


@app.get("/health", tags=["system"])
async def healthcheck() -> dict[str, str]:
    return {"status": "ok"}
