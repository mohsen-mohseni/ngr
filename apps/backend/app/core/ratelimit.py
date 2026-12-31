"""Small in-process sliding-window rate limiter.

The MVP runs a single backend process group behind nginx, so in-memory state is adequate.
If the backend is ever scaled horizontally, replace this with a shared store (decision required).
"""

import threading
import time
from collections import defaultdict, deque

from fastapi import Request

from app.core.config import get_settings
from app.core.errors import AppError


class RateLimiter:
    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def hit(self, key: str, limit: int, window_seconds: int) -> bool:
        now = time.monotonic()
        with self._lock:
            bucket = self._hits[key]
            while bucket and bucket[0] <= now - window_seconds:
                bucket.popleft()
            if len(bucket) >= limit:
                return False
            bucket.append(now)
            return True

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


limiter = RateLimiter()


def client_ip(request: Request) -> str:
    # nginx sets X-Real-IP; uvicorn runs with --proxy-headers so request.client is the real address too.
    return request.headers.get("x-real-ip") or (request.client.host if request.client else "unknown")


def enforce(request: Request, scope: str, *, limit: int, window_seconds: int, extra_key: str = "") -> None:
    if get_settings().app_env == "test":
        return
    keys = [f"{scope}:ip:{client_ip(request)}"]
    if extra_key:
        keys.append(f"{scope}:key:{extra_key.lower()}")
    for key in keys:
        if not limiter.hit(key, limit, window_seconds):
            raise AppError("rate_limited", 429)
