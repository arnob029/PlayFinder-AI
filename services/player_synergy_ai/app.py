"""Vercel ASGI entry point. Local Uvicorn can continue using main:app."""
from main import app

__all__ = ["app"]
