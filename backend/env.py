"""Load repo-root .env and normalize Supabase variable names."""

from __future__ import annotations

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def load_env() -> None:
    """Load `.env` from repo root and map VITE_* / alias keys for Python services."""
    env_path = ROOT / ".env"
    try:
        from dotenv import load_dotenv

        load_dotenv(env_path)
    except ImportError:
        if env_path.is_file():
            _parse_env_file(env_path)
    _normalize_supabase_env()


def _parse_env_file(path: Path) -> None:
    with path.open(encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, value = line.partition("=")
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = value


def _normalize_supabase_env() -> None:
    if not os.getenv("SUPABASE_URL"):
        url = (os.getenv("VITE_SUPABASE_URL") or "").strip().rstrip("/")
        if url:
            os.environ["SUPABASE_URL"] = url

    role = (
        os.getenv("SUPABASE_SERVICE_ROLE_KEY")
        or os.getenv("SUPABASE_SERVICE_KEY")
        or ""
    ).strip()
    if role and not os.getenv("SUPABASE_SERVICE_ROLE_KEY"):
        os.environ["SUPABASE_SERVICE_ROLE_KEY"] = role

    if not os.getenv("SUPABASE_ANON_KEY"):
        anon = (os.getenv("VITE_SUPABASE_ANON_KEY") or "").strip()
        if anon:
            os.environ["SUPABASE_ANON_KEY"] = anon


def get_supabase_url() -> str:
    return (
        os.getenv("SUPABASE_URL")
        or os.getenv("VITE_SUPABASE_URL")
        or ""
    ).strip().rstrip("/")


def get_supabase_key() -> str:
    """Service role preferred; falls back to anon for read-only paths."""
    return (
        os.getenv("SUPABASE_SERVICE_ROLE_KEY")
        or os.getenv("SUPABASE_SERVICE_KEY")
        or os.getenv("SUPABASE_ANON_KEY")
        or os.getenv("VITE_SUPABASE_ANON_KEY")
        or ""
    ).strip()
