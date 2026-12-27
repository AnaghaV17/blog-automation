"""
Application configuration.

Loads environment variables from `.env` (via python-dotenv) and exposes
typed, validated settings used across the FastAPI application.

Copy `.env.example` to `.env` and fill in your own values before running.
"""

from __future__ import annotations

import os
from functools import lru_cache
from typing import List

from dotenv import load_dotenv

load_dotenv()


def _get(name: str, default: str | None = None) -> str | None:
    return os.getenv(name, default)


def _get_required(name: str) -> str:
    value = _get(name)
    if not value:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value


def _get_list(name: str, default: str = "") -> List[str]:
    raw = _get(name) or default
    return [item.strip() for item in raw.split(",") if item.strip()]


class Settings:
    # --- Supabase ---
    SUPABASE_URL: str | None = _get("SUPABASE_URL")
    SUPABASE_ANON_KEY: str | None = _get("SUPABASE_ANON_KEY")

    # --- AI / Search ---
    GEMINI_API_KEY: str | None = _get("GEMINI_API_KEY")
    GEMINI_MODEL: str = _get("GEMINI_MODEL", "gemini-2.5-flash")
    SERPAPI_KEY: str | None = _get("SERPAPI_KEY")

    # --- Google Sheets ---
    SPREADSHEET_ID: str | None = _get("SPREADSHEET_ID")

    # --- Admin API key (protects admin endpoints) ---
    ADMIN_API_KEY: str | None = _get("ADMIN_API_KEY")

    # --- CORS ---
    CORS_ORIGINS: List[str] = _get_list("CORS_ORIGINS", "*")

    # --- Categories mapped to Google Sheet tab names ---
    CATEGORIES: dict[str, str] = {
        "Finance": "Finance",
        "Business": "Business",
        "Technology": "Technology",
        "Mixed Bag": "Mixed Bag",
    }

    # Processing stages
    STAGE_QUEUED = "queued"
    STAGE_WAITING = "waiting_in_queue"
    STAGE_SEARCHING = "searching_web"
    STAGE_GENERATING = "generating_content"
    STAGE_CALLING_GEMINI = "calling_gemini_api"
    STAGE_FINALIZING = "finalizing"

    # Status flow
    STATUS_AWAITING = "awaiting_processing_approval"
    STATUS_PROCESSING = "processing"
    STATUS_PENDING = "pending"
    STATUS_APPROVED = "approved"
    STATUS_REJECTED = "processing_rejected"
    STATUS_ABORTED = "processing_aborted"
    STATUS_FAILED = "processing_failed"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()


def validate() -> None:
    """Warn about missing optional settings at startup."""
    missing_optional = []
    if not settings.GEMINI_API_KEY:
        missing_optional.append("GEMINI_API_KEY")
    if not settings.SERPAPI_KEY:
        missing_optional.append("SERPAPI_KEY")
    if not settings.SPREADSHEET_ID:
        missing_optional.append("SPREADSHEET_ID")
    if not settings.ADMIN_API_KEY or settings.ADMIN_API_KEY == "change-me-to-a-strong-secret":
        missing_optional.append("ADMIN_API_KEY (use a strong secret in production)")

    if missing_optional:
        print(f"[config] Warning: optional/not configured: {', '.join(missing_optional)}")
