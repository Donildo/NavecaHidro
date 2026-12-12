"""Limite de tentativas de login por e-mail (contra adivinhação de senha).

Fica na memória do processo: com vários processos da API, cada um conta à parte.
Basta para a loja; se um dia rodar em várias máquinas, trocar por contagem no Redis.
A chave é só o e-mail porque o login chega pelo servidor do Next, então o IP
visto aqui seria sempre o mesmo.
"""

import threading
import time
from collections import deque

from app.core.config import get_settings

_failures: dict[str, deque[float]] = {}
_lock = threading.Lock()


def _key(email: str) -> str:
    return email.strip().lower()


def _recent(key: str, now: float) -> deque[float]:
    window = get_settings().login_block_minutes * 60
    q = _failures.setdefault(key, deque())
    while q and now - q[0] > window:
        q.popleft()
    return q


def retry_after(email: str) -> int:
    """Segundos até poder tentar de novo (0 = liberado)."""
    s = get_settings()
    now = time.monotonic()
    with _lock:
        q = _recent(_key(email), now)
        if len(q) < s.login_max_failures:
            return 0
        return max(1, int(s.login_block_minutes * 60 - (now - q[0])))


def record_failure(email: str) -> None:
    with _lock:
        _recent(_key(email), time.monotonic()).append(time.monotonic())


def reset(email: str | None = None) -> None:
    with _lock:
        if email is None:
            _failures.clear()
        else:
            _failures.pop(_key(email), None)
