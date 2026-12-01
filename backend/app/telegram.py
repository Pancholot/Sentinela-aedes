"""Alertas salientes por Telegram (bot creado con @BotFather).

- El token se lee de la variable de entorno TELEGRAM_BOT_TOKEN; si no existe, todo
  este módulo queda inactivo (local, pruebas) y nunca falla.
- Los chats se suscriben solos: en el grupo o chat privado se escribe /alertas y el
  bot lo registra en la tabla telegram_subscribers. /baja cancela, /estado responde
  con los indicadores del momento. TELEGRAM_CHAT_ID (opcional) agrega chats fijos.
- Se avisa cuando: se dispara la regla SIEM SA-001, una colonia o municipio llega a
  nivel «brote» (una vez al día por área) y cuando se envía una orden de servicio al ERP.
- El bot usa long polling (getUpdates), así no necesita webhook ni dominio propio.
"""
import html
import logging
import os
import threading
import time

import httpx
from sqlalchemy import delete, select

from .config import settings
from .db import SessionLocal
from .models import TelegramSubscriber
from .seed import get_meta, set_meta
from .timeutil import local_today, utcnow

log = logging.getLogger("sentinela.telegram")

DASHBOARD_URL = os.getenv("DASHBOARD_URL", "https://sentinela-aedes.vercel.app")
ASYNC = True  # las pruebas lo ponen en False para enviar en el mismo hilo


def enabled() -> bool:
    return bool(settings.telegram_bot_token)


def _call(method: str, payload: dict, timeout: float = 15.0) -> object:
    """Llama a la API de Telegram. Los errores nunca incluyen la URL (lleva el token)."""
    url = f"https://api.telegram.org/bot{settings.telegram_bot_token}/{method}"
    try:
        resp = httpx.post(url, json=payload, timeout=timeout)
        data = resp.json()
    except Exception as exc:  # red caída, respuesta no JSON, etc.
        raise RuntimeError(f"Telegram {method}: {type(exc).__name__}") from None
    if not data.get("ok"):
        raise RuntimeError(f"Telegram {method}: {data.get('description', 'error')}")
    return data.get("result")


def _send(chat_id: str, text: str) -> None:
    _call("sendMessage", {"chat_id": chat_id, "text": text, "parse_mode": "HTML",
                          "disable_web_page_preview": True})


def recipients() -> list[str]:
    with SessionLocal() as db:
        subs = db.scalars(select(TelegramSubscriber.chat_id)).all()
    return list(dict.fromkeys([*settings.telegram_chat_ids, *subs]))


def _send_all(text: str) -> int:
    sent = 0
    for chat_id in recipients():
        try:
            _send(chat_id, text)
            sent += 1
        except Exception as exc:
            log.warning("No se pudo enviar la alerta a %s: %s", chat_id, exc)
    return sent


def notify(text: str) -> None:
    """Envía una alerta a todos los chats suscritos sin bloquear la petición."""
    if not enabled():
        return
    if ASYNC:
        threading.Thread(target=_send_all, args=(text,), name="telegram-notify", daemon=True).start()
    else:
        _send_all(text)


esc = html.escape


# ------------------------------------------------------------ mensajes

def alerta_siem(ip: str, intentos: int, bloqueo_hasta: str | None = None) -> None:
    accion = (f"🛡️ <b>Respuesta automática (playbook SOAR PB-01):</b> IP bloqueada 30 min en la API de ingesta, "
              f"vence a las {esc(bloqueo_hasta)}.\n" if bloqueo_hasta else "")
    notify(
        "🚨 <b>Alerta SIEM · regla SA-001</b>\n"
        "Posible fuerza bruta contra la API de telemetría IoT.\n"
        f"IP de origen: <code>{esc(ip or 'desconocida')}</code> · {intentos} llaves inválidas en 60 s\n"
        f"{accion}"
        "Siguiente paso del SOC: si la IP es de un gateway propio, rotar su llave.\n"
        f"Detalle: {esc(DASHBOARD_URL)} → Operación e integración"
    )


def alerta_brote(nombre: str, tipo: str, p: int, variables: list[str]) -> None:
    lista = "\n".join(f"• {esc(v)}" for v in variables[:3])
    notify(
        f"🔴 <b>Riesgo de BROTE · {esc(nombre)}</b> ({esc(tipo)})\n"
        f"Probabilidad de brote: <b>{p}%</b> en 2 semanas.\n"
        f"Qué lo explica:\n{lista}\n"
        f"Acción recomendada: control larvario y nebulización en 48 h.\n{esc(DASHBOARD_URL)}"
    )


def alerta_orden(folio: str, nombre: str, nivel: str, p: int, importe: float) -> None:
    notify(
        f"📤 <b>Orden de servicio {esc(folio)}</b> enviada al ERP\n"
        f"Brigada de control vectorial · {esc(nombre)} · riesgo {esc(nivel)} {p}%\n"
        f"Requisición de materiales: ${importe:,.2f} MXN"
    )


# ------------------------------------------------------------ comandos del bot

AYUDA = (
    "<b>Sentinela Aedes · alertas de dengue</b>\n"
    "/alertas — recibir alertas en este chat\n"
    "/estado — indicadores del momento\n"
    "/baja — dejar de recibir alertas"
)


def _estado_text() -> str:
    from .analytics import LEVELS, dashboard_cache, level_of  # import tardío: evita ciclos
    with SessionLocal() as db:
        d = dashboard_cache.get(db)
    k, f = d["kpis"], d["forecast"]
    brote = [c["name"] for c in d["colonias"] if level_of(c["p"][1]) == 3]
    alto = sum(1 for c in d["colonias"] if level_of(c["p"][1]) == 2)
    return (
        f"<b>Sentinela Aedes · semana {d['meta']['epi_week']} de {d['meta']['epi_year']}</b>\n"
        f"Casos pronosticados (2 semanas): <b>{f['mean'][1]}</b> · umbral {f['threshold']}\n"
        f"Colonias en brote: {len(brote)}{' (' + esc(', '.join(brote)) + ')' if brote else ''} · en alto: {alto}\n"
        f"Positividad de ovitrampas: {k['ipo']}% · nodos en línea: {k['nodes_online']}/{k['nodes_total']}\n"
        f"{esc(DASHBOARD_URL)}"
    )


def handle_update(update: dict) -> str | None:
    """Procesa un mensaje recibido por el bot y regresa la respuesta enviada."""
    msg = update.get("message") or update.get("channel_post") or {}
    text = (msg.get("text") or "").strip()
    chat = msg.get("chat") or {}
    if not text.startswith("/") or "id" not in chat:
        return None
    cmd = text.split()[0].split("@")[0].lower()
    chat_id = str(chat["id"])
    title = chat.get("title") or chat.get("first_name") or chat.get("username") or ""
    if cmd in ("/start", "/alertas"):
        with SessionLocal() as db:
            if db.get(TelegramSubscriber, chat_id) is None:
                db.add(TelegramSubscriber(chat_id=chat_id, title=title[:120], created_at=utcnow()))
                db.commit()
        reply = ("✅ Listo: este chat recibirá las alertas de Sentinela Aedes "
                 "(brotes, órdenes al ERP y eventos de seguridad).\n\n" + AYUDA)
    elif cmd == "/baja":
        with SessionLocal() as db:
            db.execute(delete(TelegramSubscriber).where(TelegramSubscriber.chat_id == chat_id))
            db.commit()
        reply = "Este chat ya no recibirá alertas. Escribe /alertas para volver a suscribirte."
    elif cmd == "/estado":
        reply = _estado_text()
    elif cmd in ("/ayuda", "/help"):
        reply = AYUDA
    else:
        return None
    try:
        _send(chat_id, reply)
    except Exception as exc:
        log.warning("No se pudo responder a %s: %s", chat_id, exc)
    return reply


# ------------------------------------------------------------ vigilancia de brotes

def check_brotes() -> int:
    """Avisa una vez al día por cada colonia o municipio que llega a nivel «brote» (2 semanas).

    La primera vez solo registra los brotes que ya existían, para no saturar el chat."""
    from .analytics import dashboard_cache, level_of
    today = local_today().isoformat()
    sent = 0
    with SessionLocal() as db:
        d = dashboard_cache.get(db)
        first_run = get_meta(db, "tg_brote_init") is None
        for item, tipo in [*((c, "colonia de Mérida") for c in d["colonias"]),
                           *((m, "municipio") for m in d["municipios"])]:
            p = item["p"][1]
            if level_of(p) != 3:
                continue
            key = f"tg_brote:{item['key']}"
            if get_meta(db, key) == today:
                continue
            set_meta(db, key, today)
            if not first_run:
                alerta_brote(item["name"], tipo, p, [x["text"] for x in item["drivers"]])
                sent += 1
        if first_run:
            set_meta(db, "tg_brote_init", today)
        db.commit()
    return sent


class TelegramBot:
    """Hilo que recibe los comandos (long polling) y revisa brotes cada 2 minutos."""

    def __init__(self) -> None:
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self.offset = 0
        self._last_check = 0.0

    def start(self) -> None:
        if not enabled() or (self._thread and self._thread.is_alive()):
            return
        self._thread = threading.Thread(target=self._run, name="telegram-bot", daemon=True)
        self._thread.start()
        log.info("Bot de Telegram activo (long polling)")

    def stop(self) -> None:
        self._stop.set()

    @property
    def running(self) -> bool:
        return bool(self._thread and self._thread.is_alive())

    def _run(self) -> None:
        try:
            _call("deleteWebhook", {"drop_pending_updates": False})
            _call("setMyCommands", {"commands": [
                {"command": "alertas", "description": "Recibir alertas en este chat"},
                {"command": "estado", "description": "Indicadores del momento"},
                {"command": "baja", "description": "Dejar de recibir alertas"},
            ]})
        except Exception as exc:
            log.warning("Configuración inicial del bot: %s", exc)
        while not self._stop.is_set():
            try:
                updates = _call("getUpdates", {"offset": self.offset, "timeout": 25,
                                               "allowed_updates": ["message", "channel_post"]}, timeout=35)
                for upd in updates or []:
                    self.offset = max(self.offset, upd["update_id"] + 1)
                    handle_update(upd)
            except Exception as exc:
                log.warning("%s; reintento en 10 s", exc)
                self._stop.wait(10)
            if time.monotonic() - self._last_check > 120:
                self._last_check = time.monotonic()
                try:
                    check_brotes()
                except Exception:
                    log.exception("Error al revisar brotes")
