from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi import Header, Query
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from typing import Dict, List, Optional, Literal
import json
import asyncio
import uuid
import sqlite3
import hashlib
import secrets
import hmac
import os
import time
import ipaddress
import math
import base64
from contextlib import closing

#new add by youzi
import time
from typing import Dict, Optional
from pydantic import Field
#new add by youzi end

app = FastAPI(title="LiveCast API", version="1.3")
STATIC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

class LoginRequest(BaseModel):
    username: str
    password: str

class SignupRequest(BaseModel):
    username: str = Field(min_length=2, max_length=24)
    password: str = Field(min_length=8, max_length=128)
    theme: Literal["aurora", "twilight", "horizon"] = "aurora"

class PasswordChangeRequest(BaseModel):
    password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)

class ThemeRequest(BaseModel):
    theme: Literal["aurora", "twilight", "horizon"]

class CreateRoomRequest(BaseModel):
    title: str
    host_username: str

class RoomState(BaseModel):
    room_id: str
    title: str
    host_username: str
    cohosts: List[str] = []
    is_active: bool = True
    youtube_music: Optional[dict] = None
    publishers: List[str] = Field(default_factory=list)
    created_at: float = Field(default_factory=time.monotonic)
    host_joined: bool = False

#new add by youzi
GIFT_SCORE_MAP = {
    "玫瑰花": 10,
    "星光補給": 50,
    "熱氣球": 100,
    "摩天輪": 200,
    "特斯拉": 500,
    "大別墅": 1000,
    }

class CrossRoomPKSession(BaseModel):
    pk_id: str
    room_a: str
    host_a: str
    room_b: str
    host_b: str
    scores: Dict[str, int] = Field(default_factory=dict)  # key 為主播帳號
    ends_at: Optional[float] = None
    active: bool = True

active_pk_sessions: Dict[str, CrossRoomPKSession] = {}
room_to_pk: Dict[str, str] = {}           # room_id -> pk_id
pending_pk_invites: Dict[str, dict] = {}   # target_host -> 邀請資訊

def find_host_room(target_username: str) -> Optional[str]:
    """依目標主播帳號找出目前開播且已連線的 room_id"""
    for r_id, room in active_rooms.items():
        if room.is_active and room.host_username == target_username and manager.is_user_connected(r_id, target_username):
            return r_id
    return None

def get_pk_session_by_room(room_id: str) -> Optional[CrossRoomPKSession]:
    pk_id = room_to_pk.get(room_id)
    if not pk_id:
        return None
    session = active_pk_sessions.get(pk_id)
    if session and session.active:
        return session
    return None

def build_cross_pk_payload(session: Optional[CrossRoomPKSession]) -> Optional[dict]:
    if not session:
        return None
    return {
        "pk_id": session.pk_id,
        "active": session.active,
        "room_a": session.room_a,
        "host_a": session.host_a,
        "room_b": session.room_b,
        "host_b": session.host_b,
        "scores": dict(session.scores),
        "ends_at": session.ends_at,
    }

async def broadcast_to_pk_rooms(session: CrossRoomPKSession, packet: dict):
    raw = json.dumps(packet)
    for r_id in (session.room_a, session.room_b):
        if r_id:
            await manager.broadcast(r_id, raw, exclude=None)

async def finalize_pk_session(session: CrossRoomPKSession, reason: str = "time_up"):
    """結束 PK、計算勝負、清理房間映射，並廣播 pk_result 給雙方房間"""
    if not session or not session.active:
        return  # 避免重複結算

    session.active = False
    room_to_pk.pop(session.room_a, None)
    room_to_pk.pop(session.room_b, None)

    score_a = session.scores.get(session.host_a, 0)
    score_b = session.scores.get(session.host_b, 0)
    if score_a > score_b:
        winner = session.host_a
    elif score_b > score_a:
        winner = session.host_b
    else:
        winner = "draw"

    result_payload = {
        "type": "pk_result",
        "pk_id": session.pk_id,
        "reason": reason,
        "winner": winner,
        "host_a": session.host_a,
        "host_b": session.host_b,
        "room_a": session.room_a,
        "room_b": session.room_b,
        "scores": dict(session.scores),
        "pk": build_cross_pk_payload(session),
    }
    await broadcast_to_pk_rooms(session, result_payload)


async def auto_finish_pk_after_delay(pk_id: str, duration_sec: float):
    """背景計時器：倒數結束後自動結算並廣播結果"""
    await asyncio.sleep(max(0, duration_sec))
    session = active_pk_sessions.get(pk_id)
    if session and session.active:
        await finalize_pk_session(session, reason="time_up")

def cleanup_pk_for_room(room_id: str):
    """清理某個房間對應的跨房 PK 狀態，避免另一方殘留卡住"""
    pk_id = room_to_pk.pop(room_id, None)
    if not pk_id:
        return
    session = active_pk_sessions.get(pk_id)
    if not session:
        return
    session.active = False
    session.ends_at = None
    other_room = session.room_b if session.room_a == room_id else session.room_a
    if other_room:
        room_to_pk.pop(other_room, None)

async def finish_pk_on_stream_end(room_id: str, reason: str = "stream_ended"):
    session = get_pk_session_by_room(room_id)
    if not session or not session.active:
        return

    session.active = False
    room_to_pk.pop(session.room_a, None)
    room_to_pk.pop(session.room_b, None)

    scores = dict(session.scores)
    score_a = scores.get(session.host_a, 0)
    score_b = scores.get(session.host_b, 0)

    # 判定勝負：若任一方結束直播，可依分數判定，或讓仍在線的一方獲勝（視你的規則擇一）
    if room_id == session.room_a and score_b >= score_a:
        winner = session.host_b
    elif room_id == session.room_b and score_a >= score_b:
        winner = session.host_a
    elif score_a > score_b:
        winner = session.host_a
    elif score_b > score_a:
        winner = session.host_b
    else:
        winner = "draw"

    active_pk_sessions.pop(session.pk_id, None)

    result_payload = {
        "type": "pk_result",
        "pk_id": session.pk_id,
        "reason": reason,
        "ended_room": room_id,
        "room_a": session.room_a,
        "host_a": session.host_a,
        "room_b": session.room_b,
        "host_b": session.host_b,
        "scores": scores,
        "winner": winner,
        "pk": build_cross_pk_payload(session),
    }
    await broadcast_to_pk_rooms(session, result_payload)
#new add by youzi end

active_rooms: Dict[str, RoomState] = {}
sessions: Dict[str, str] = {}
DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "livecast.db")

THEMES = {"aurora", "twilight", "horizon"}

def init_user_db():
    with closing(sqlite3.connect(DB_PATH)) as db, db:
        # Serialize migration across startup workers; preserve existing accounts/passwords.
        db.execute("BEGIN IMMEDIATE")
        db.execute("""CREATE TABLE IF NOT EXISTS users (
            username TEXT PRIMARY KEY COLLATE NOCASE,
            password_hash TEXT NOT NULL,
            salt TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            theme TEXT NOT NULL DEFAULT 'aurora'
        )""")
        columns = {row[1] for row in db.execute("PRAGMA table_info(users)")}
        if "theme" not in columns:
            db.execute("ALTER TABLE users ADD COLUMN theme TEXT NOT NULL DEFAULT 'aurora'")
        db.execute("UPDATE users SET theme = 'aurora' WHERE theme IS NULL OR theme NOT IN ('aurora', 'twilight', 'horizon')")

def hash_password(password: str, salt: Optional[str] = None):
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), bytes.fromhex(salt), 240_000).hex()
    return digest, salt

def issue_session(username: str, theme: str = "aurora"):
    token = secrets.token_urlsafe(32)
    sessions[token] = username
    return {"status": "success", "username": username, "role": "user", "token": token, "theme": theme}

def authenticated_username(authorization: Optional[str]):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="請先登入")
    username = sessions.get(authorization[7:].strip())
    if not username:
        raise HTTPException(status_code=401, detail="登入已過期，請重新登入")
    return username

@app.on_event("startup")
async def startup():
    await asyncio.to_thread(init_user_db)

class ConnectionManager:
    def __init__(self):
        self.rooms: Dict[str, Dict[WebSocket, str]] = {}

    async def connect(self, room_id: str, websocket: WebSocket):
        await websocket.accept()
        if room_id not in self.rooms:
            self.rooms[room_id] = {}
        self.rooms[room_id][websocket] = ""

    async def set_user(self, room_id: str, websocket: WebSocket, user_name: str):
        if room_id not in self.rooms:
            return
        replaced = [old_ws for old_ws, name in list(self.rooms[room_id].items())
                    if name == user_name and old_ws != websocket]
        # Register the replacement before awaiting close; the old socket's finally
        # must see the new connection and must not end its host's live room.
        for old_ws in replaced:
            self.rooms[room_id].pop(old_ws, None)
        self.rooms[room_id][websocket] = user_name
        for old_ws in replaced:
            try:
                await old_ws.close()
            except Exception:
                pass
        return bool(replaced)

    def get_users(self, room_id: str) -> List[str]:
        if room_id in self.rooms:
            return list(set(name for name in self.rooms[room_id].values() if name))
        return []

    def has_connections(self, room_id: str) -> bool:
        return bool(self.rooms.get(room_id))

    def is_user_connected(self, room_id: str, user_name: str) -> bool:
        return bool(user_name and user_name in self.get_users(room_id))

    def disconnect(self, room_id: str, websocket: WebSocket) -> str:
        user_name = ""
        if room_id in self.rooms:
            user_name = self.rooms[room_id].pop(websocket, "")
            if not self.rooms[room_id]:
                del self.rooms[room_id]
        return user_name

    async def broadcast(self, room_id: str, message: str, exclude: WebSocket = None):
        if room_id not in self.rooms:
            return
        tasks = []
        for connection in list(self.rooms[room_id].keys()):
            if connection != exclude:
                tasks.append(self._safe_send(connection, message, room_id))
        if tasks:
            await asyncio.gather(*tasks, return_exceptions=True)

    async def send_to_user(self, room_id: str, target: str, packet: dict):
        for ws, name in list(self.rooms.get(room_id, {}).items()):
            if name == target:
                await self._safe_send(ws, json.dumps(packet), room_id)
                return

    async def _safe_send(self, ws: WebSocket, message: str, room_id: str):
        try:
            await ws.send_text(message)
        except Exception:
            self.disconnect(room_id, ws)

    #new add by youzi
    async def send_personal_message(self, ws: WebSocket, packet: dict, room_id: str = ""):
        await self._safe_send(ws, json.dumps(packet), room_id)
    #new add by youzi end

manager = ConnectionManager()

@app.get("/")
async def get_lobby():
    return FileResponse("lobby.html", headers={"Cache-Control": "no-store, no-cache, must-revalidate"})

@app.get("/room")
async def get_room():
    return FileResponse("index.html", headers={"Cache-Control": "no-store, no-cache, must-revalidate"})

@app.post("/api/signup")
async def signup(req: SignupRequest):
    username = req.username.strip()
    if len(username) < 2 or any(ord(ch) < 32 for ch in username):
        raise HTTPException(status_code=400, detail="帳號需至少 2 個字元")
    password_hash, salt = hash_password(req.password)
    try:
        with closing(sqlite3.connect(DB_PATH)) as db, db:
            db.execute("INSERT INTO users (username, password_hash, salt, theme) VALUES (?, ?, ?, ?)",
                       (username, password_hash, salt, req.theme))
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="這個帳號已經註冊")
    return issue_session(username, req.theme)

@app.post("/api/login")
async def login(req: LoginRequest):
    username = req.username.strip()
    with closing(sqlite3.connect(DB_PATH)) as db, db:
        row = db.execute("SELECT username, password_hash, salt, theme FROM users WHERE username = ?", (username,)).fetchone()
    if not row:
        raise HTTPException(status_code=401, detail="帳號或密碼錯誤")
    submitted_hash, _ = hash_password(req.password, row[2])
    if not hmac.compare_digest(submitted_hash, row[1]):
        raise HTTPException(status_code=401, detail="帳號或密碼錯誤")
    return issue_session(row[0], row[3])

@app.get("/api/me")
async def get_me(authorization: Optional[str] = Header(None)):
    username = authenticated_username(authorization)
    with closing(sqlite3.connect(DB_PATH)) as db, db:
        row = db.execute("SELECT username, theme FROM users WHERE username = ?", (username,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="找不到帳號")
    return {"username": row[0], "role": "user", "theme": row[1]}

@app.post("/api/user/theme")
async def update_user_theme(req: ThemeRequest, authorization: Optional[str] = Header(None)):
    username = authenticated_username(authorization)
    if req.theme not in THEMES:
        raise HTTPException(status_code=400, detail="不支援的主題")
    with closing(sqlite3.connect(DB_PATH)) as db, db:
        changed = db.execute("UPDATE users SET theme = ? WHERE username = ?", (req.theme, username))
        if changed.rowcount != 1:
            raise HTTPException(status_code=404, detail="找不到帳號")
    return {"username": username, "theme": req.theme}

def invalidate_user_sessions(username):

    for token, owner in list(sessions.items()):

        if owner.casefold() == username.casefold():

            sessions.pop(token, None)



def verify_current_password(db, username, password):

    row = db.execute("SELECT password_hash, salt FROM users WHERE username = ?", (username,)).fetchone()

    if not row or not hmac.compare_digest(hash_password(password, row[1])[0], row[0]):

        raise HTTPException(status_code=400, detail="Current password is incorrect")



@app.post("/api/user/password")

async def change_password(req: PasswordChangeRequest, authorization: Optional[str] = Header(None)):

    username = authenticated_username(authorization)

    with closing(sqlite3.connect(DB_PATH)) as db, db:

        verify_current_password(db, username, req.password)

        digest, salt = hash_password(req.new_password)

        db.execute("UPDATE users SET password_hash=?, salt=? WHERE username=?", (digest, salt, username))

    invalidate_user_sessions(username)

    return {"status": "success"}



@app.post("/api/logout")
async def logout(authorization: Optional[str] = Header(None)):
    if authorization and authorization.startswith("Bearer "):
        sessions.pop(authorization[7:].strip(), None)
    return {"status": "success"}

@app.get("/api/rtc-config")
async def rtc_config():
    """Give browsers short-lived coturn credentials; never expose the shared secret."""
    servers = [{"urls": ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"]}]
    urls = [url.strip() for url in os.getenv("LIVECAST_TURN_URLS", "").split(",")
            if url.strip().startswith(("turn:", "turns:"))]
    secret = os.getenv("LIVECAST_TURN_SECRET", "")
    if urls and secret:
        # TURN REST API / coturn use-auth-secret (HMAC-SHA1).
        username = f"{int(time.time()) + 3600}:{secrets.token_hex(8)}"
        credential = base64.b64encode(hmac.new(secret.encode(), username.encode(), hashlib.sha1).digest()).decode()
        servers.append({"urls": urls, "username": username, "credential": credential})
    return JSONResponse({"iceServers": servers, "turnConfigured": len(servers) > 1},
                        headers={"Cache-Control": "no-store"})


ROOM_JOIN_GRACE_SECONDS = 120

async def prune_abandoned_rooms():
    for room_id, room in list(active_rooms.items()):
        if manager.is_user_connected(room_id, room.host_username):
            continue
        if not room.is_active or room.host_joined or time.monotonic() - room.created_at > ROOM_JOIN_GRACE_SECONDS:
            room.is_active = False
            active_rooms.pop(room_id, None)
            await manager.broadcast(room_id, json.dumps({"type": "stream_ended", "message": "主播已離開頻道，直播已結束。"}))

@app.get("/api/rooms")
async def list_rooms():
    await prune_abandoned_rooms()
    result = []
    for r_id, room in list(active_rooms.items()):
        # A newly created room remains available for the host's navigation,
        # but is not advertised as LIVE until the authenticated host joins.
        if not room.is_active or not manager.is_user_connected(r_id, room.host_username):
            continue
        result.append({"room_id": r_id, "title": room.title,
                       "host_username": room.host_username, "user_count": len(manager.get_users(r_id))})
    return result

@app.post("/api/rooms/create")
async def create_room(req: CreateRoomRequest, authorization: Optional[str] = Header(None)):
    host_username = authenticated_username(authorization)
    await prune_abandoned_rooms()
    for room in active_rooms.values():
        if room.is_active and room.host_username == host_username:
            return {"status": "success", "room_id": room.room_id, "title": room.title}
    room_id = str(uuid.uuid4())[:6]
    while room_id in active_rooms:
        room_id = str(uuid.uuid4())[:6]
    new_room = RoomState(room_id=room_id, title=req.title.strip() or f"{host_username} 的實況頻道", host_username=host_username)
    active_rooms[room_id] = new_room
    return {"status": "success", "room_id": room_id, "title": new_room.title}

async def cleanup_room_connection(room_id, websocket, current_sender, auth_username):
    left_user = manager.disconnect(room_id, websocket) or current_sender
    # A replaced socket is not a user leaving. Keep publisher/cohost state
    # and avoid sending user_leave to peers while the replacement is online.
    if manager.is_user_connected(room_id, left_user):
        return
    room_meta = active_rooms.get(room_id)
    if room_meta and left_user in room_meta.publishers:
        room_meta.publishers.remove(left_user)
    # A host leaving ends the broadcast even when viewers are still connected.
    # This also prevents an abandoned room from remaining LIVE in the lobby.
    if (room_meta and auth_username == room_meta.host_username
            and not manager.is_user_connected(room_id, room_meta.host_username)):
        room_meta.is_active = False
        active_rooms.pop(room_id, None)
        await manager.broadcast(room_id, json.dumps({
            "type": "stream_ended",
            "message": "主播已離開頻道，直播已結束。"
        }), exclude=None)

    if left_user:
        if room_meta and left_user in room_meta.cohosts:
            room_meta.cohosts.remove(left_user)
            await manager.broadcast(room_id, json.dumps({
                "type": "cohost_status_change",
                "cohost": left_user,
                "action": "stop"
            }), exclude=None)

        await manager.broadcast(room_id, json.dumps({"type": "user_leave", "sender": left_user}), exclude=None)
        remain_users = manager.get_users(room_id)
        await manager.broadcast(room_id, json.dumps({"type": "user_list", "users": remain_users}), exclude=None)

    # If the room's final socket vanished without a clean host close (for
    # example, browser shutdown or network loss), drop the stale lobby entry.
    if not manager.has_connections(room_id) and (not room_meta or room_meta.host_joined or time.monotonic() - room_meta.created_at > ROOM_JOIN_GRACE_SECONDS):
        stale_room = active_rooms.pop(room_id, None)
        if stale_room:
            stale_room.is_active = False

@app.websocket("/ws/{room_id}")
async def websocket_endpoint(websocket: WebSocket, room_id: str, token: str = Query("")):
    room = active_rooms.get(room_id)
    try:
        local_stress = os.getenv("LIVECAST_ALLOW_LOCAL_STRESS_TEST") == "1" and ipaddress.ip_address(websocket.client.host).is_loopback
    except (ValueError, AttributeError):
        local_stress = False
    if (not room or not room.is_active) and not local_stress:
        await websocket.accept()
        await websocket.send_text(json.dumps({"type": "stream_ended", "message": "頻道已關閉，即將返回大廳"}))
        await websocket.close(code=1008)
        return
    await manager.connect(room_id, websocket)
    auth_username = sessions.get(token)
    current_sender = auth_username or f"訪客_{secrets.token_hex(2)}"
    try:
        while True:
            data = await websocket.receive_text()
            try:
                packet = json.loads(data)
                if not isinstance(packet, dict):
                    continue
                p_type = packet.get("type")
                if p_type not in {
                    "ping", "join", "close_room", "cohost_request", "cohost_response",
                    "cohost_hangup", "youtube_music", "chat", "caption", "caption_clear", "action_notice",
                    "webrtc_offer", "webrtc_answer", "webrtc_ice", "webrtc_ready",
                    #new add by youzi
                    "pk_invite", "pk_respond", "pk_end","pk_start",
                    #new add by youzi end
                    "video_start", "video_stop", "stress_probe"
                }:
                    continue
                if p_type == "stress_probe":
                    peer = websocket.client
                    peer_host = peer.host if peer else ""
                    try:
                        is_local_peer = ipaddress.ip_address(peer_host).is_loopback
                    except ValueError:
                        is_local_peer = False
                    payload = packet.get("payload")
                    if (os.getenv("LIVECAST_ALLOW_LOCAL_STRESS_TEST") != "1" or not is_local_peer
                            or not isinstance(packet.get("run_id"), str)
                            or not isinstance(payload, str) or len(payload) > 512 * 1024):
                        continue
                if auth_username and sessions.get(token) != auth_username:
                    await websocket.send_text(json.dumps({
                        "type": "auth_required", "scope": "session", "authenticated": False,
                        "message": "登入已失效，請重新登入。"
                    }))
                    await websocket.close(code=1008)
                    break
                sender = packet.get("sender", "")

                if p_type == "ping":
                    await websocket.send_text(json.dumps({"type": "pong", "sent_at": packet.get("sent_at")}))
                    continue

                sender = auth_username or current_sender

                replaced_connection = False
                if sender:
                    current_sender = sender
                    replaced_connection = await manager.set_user(room_id, websocket, sender)
                    packet["sender"] = sender
                    data = json.dumps(packet)

                room_meta = active_rooms.get(room_id)
                if replaced_connection and room_meta and sender in room_meta.publishers:
                    # The old tab loses its camera when its socket closes. Keep the
                    # room, but do not advertise media until the replacement starts it.
                    room_meta.publishers.remove(sender)
                    await manager.broadcast(room_id, json.dumps({"type": "video_stop", "sender": sender}), exclude=websocket)

                if p_type.startswith("webrtc_"):
                    target = packet.get("target")
                    if (not room_meta or not room_meta.is_active or not isinstance(target, str)
                            or target == sender or target not in manager.get_users(room_id)):
                        continue
                    publisher = packet.get("publisher", sender)
                    if p_type == "webrtc_ready":
                        if target not in room_meta.publishers:
                            continue
                        forwarded = {"type": p_type, "sender": sender, "target": target}
                    else:
                        connection_id = packet.get("connection_id")
                        if (publisher not in {sender, target} or publisher not in room_meta.publishers
                                or not isinstance(connection_id, str) or not 1 <= len(connection_id) <= 100):
                            continue
                        forwarded = {"type": p_type, "sender": sender, "target": target,
                                     "publisher": publisher, "connection_id": connection_id}
                        if p_type in {"webrtc_offer", "webrtc_answer"}:
                            expected = "offer" if p_type == "webrtc_offer" else "answer"
                            if (p_type == "webrtc_offer" and sender != publisher) or (p_type == "webrtc_answer" and target != publisher):
                                continue
                            description = packet.get("description")
                            if (not isinstance(description, dict) or description.get("type") != expected
                                    or not isinstance(description.get("sdp"), str) or len(description["sdp"]) > 128000):
                                continue
                            forwarded["description"] = description
                        else:
                            candidate = packet.get("candidate")
                            if candidate is not None and (not isinstance(candidate, dict) or len(json.dumps(candidate)) > 8000):
                                continue
                            forwarded["candidate"] = candidate
                    await manager.send_to_user(room_id, target, forwarded)
                    continue

                if p_type in {"chat", "action_notice", "caption", "caption_clear"} and not auth_username:
                    scope = "caption" if p_type == "caption" else "gift" if p_type == "action_notice" else "chat"
                    await websocket.send_text(json.dumps({
                        "type": "auth_required", "scope": scope, "authenticated": False,
                        "message": "訪客只能觀看直播，請登入或註冊後再使用此功能。"
                    }))
                    continue

                if p_type in {"caption", "caption_clear"} and not (
                    room_meta and auth_username == room_meta.host_username
                ):
                    await websocket.send_text(json.dumps({
                        "type": "auth_required", "scope": "caption",
                        "message": "即時字幕僅限主講人發送。"
                    }))
                    continue

                if p_type == "chat":
                    content = packet.get("content")
                    if not isinstance(content, str) or not content.strip():
                        continue
                    packet["content"] = content.strip()[:500]
                elif p_type == "caption":
                    caption = packet.get("text")
                    if not isinstance(caption, str) or not caption.strip():
                        continue
                    packet["text"] = caption.strip()[:160]
                elif p_type == "action_notice":
                    gift = packet.get("actionName")
                    if gift not in {"摩天輪", "特斯拉", "大別墅", "星光補給", "熱氣球", "玫瑰花"}:
                        continue
                    packet["content"] = f"送出 [{gift}]"

                    #new add by youzi
                    pk_session = get_pk_session_by_room(room_id)
                    pk_payload = None
                    if pk_session and pk_session.active:
                        # 關鍵檢查：若倒計時已結束，不再計入分數，並立即結算
                        if pk_session.ends_at and time.time() >= pk_session.ends_at:
                            await finalize_pk_session(pk_session, reason="time_up")
                        else:
                            add_points = GIFT_SCORE_MAP.get(gift, 10)
                            if room_id == pk_session.room_a:
                                target_host = pk_session.host_a
                            elif room_id == pk_session.room_b:
                                target_host = pk_session.host_b
                            else:
                                target_host = None

                            if target_host:
                                pk_session.scores[target_host] = pk_session.scores.get(target_host, 0) + add_points
                                pk_payload = build_cross_pk_payload(pk_session)

                    notice_packet = {
                        "type": "action_notice",
                        "sender": sender,
                        "actionName": gift,
                        "content": packet["content"],
                        "pk": pk_payload,  # PK 結束後這裡會是 None，前端就不會再更新 PK 分數
                    }
                    # 若 PK 進行中，同步廣播給雙房；若已結束，只廣播給本房一般禮物特效
                    if pk_payload and pk_session:
                        await broadcast_to_pk_rooms(pk_session, notice_packet)
                    else:
                        await manager.broadcast(room_id, json.dumps(notice_packet), exclude=None)
                    continue
                    #new add by youzi end

                if p_type in {"video_start", "video_stop"}:
                    can_stream = bool(room_meta and auth_username and (
                        auth_username == room_meta.host_username or auth_username in room_meta.cohosts
                    ))
                    if not can_stream:
                        await websocket.send_text(json.dumps({
                            "type": "auth_required", "scope": "stream",
                            "message": "只有主講人或已核准的連麥者可以傳送影音。"
                        }))
                        continue
                    if p_type == "video_start" and sender not in room_meta.publishers:
                        room_meta.publishers.append(sender)
                    if p_type == "video_stop" and sender in room_meta.publishers:
                        room_meta.publishers.remove(sender)

                if p_type == "join" and sender:
                    is_host = (room_meta and room_meta.host_username == sender and auth_username == sender)
                    role = "host" if is_host else "viewer"
                    if is_host:
                        room_meta.host_joined = True

                    #new add by youzi
                    pk_session = get_pk_session_by_room(room_id)
                    if pk_session and pk_session.active and pk_session.ends_at and time.time() >= pk_session.ends_at:
                        await finalize_pk_session(pk_session, reason="time_up")
                        pk_session = None
                    active_pk_payload = build_cross_pk_payload(pk_session) if (pk_session and pk_session.active) else None
                    #new add by youzi end

                    await websocket.send_text(json.dumps({
                        "type": "role_assignment",
                        "role": role,
                        "username": sender,
                        "authenticated": bool(auth_username),
                        "publishers": room_meta.publishers if room_meta else [],
                        "room_title": room_meta.title if room_meta else f"頻道 {room_id}",
                        #new add by youzi
                        "host_username": room_meta.host_username if room_meta else "",                        
                        "pk": active_pk_payload
                        #new add by youzi end
                    }))
                    if room_meta and room_meta.youtube_music:
                        await websocket.send_text(json.dumps(room_meta.youtube_music))

                    await manager.broadcast(room_id, json.dumps({"type": "user_join", "sender": sender}), exclude=websocket)
                    users = manager.get_users(room_id)
                    await manager.broadcast(room_id, json.dumps({"type": "user_list", "users": users}), exclude=None)
                    continue

                if p_type == "close_room":
                    if room_meta and room_meta.host_username == sender and auth_username == sender:
                        room_meta.is_active = False
                        active_rooms.pop(room_id, None)
                        await manager.broadcast(room_id, json.dumps({
                            "type": "stream_ended",
                            "message": "主講人已結束本次實況連線。"
                        }), exclude=websocket)
                        #new add by youzi
                        await finish_pk_on_stream_end(room_id, reason="host_disconnected")
                        #new add by youzi end
                    continue

                if p_type == "cohost_request":
                    host_name = room_meta.host_username if room_meta else ""
                    if auth_username:
                        await manager.broadcast(room_id, json.dumps({
                            "type": "cohost_request_incoming",
                            "applicant": sender,
                            "host_username": host_name
                        }), exclude=websocket)
                    else:
                        await websocket.send_text(json.dumps({"type": "auth_required", "scope": "cohost", "message": "登入後才能申請連麥"}))
                    continue

                if p_type == "cohost_response":
                    if room_meta and room_meta.host_username == sender and auth_username == sender:
                        applicant = packet.get("applicant")
                        accepted = packet.get("accepted", False)
                        if accepted and applicant not in room_meta.cohosts:
                            room_meta.cohosts.append(applicant)

                        await manager.broadcast(room_id, json.dumps({
                            "type": "cohost_response_result",
                            "applicant": applicant,
                            "accepted": accepted,
                            "host": sender
                        }), exclude=None)
                    continue

                if p_type == "youtube_music":
                    can_control_music = bool(room_meta and auth_username and (
                        auth_username == room_meta.host_username or auth_username in room_meta.cohosts
                    ))
                    video_id = packet.get("video_id", "")
                    action = packet.get("action")
                    if (not can_control_music or action not in {"play", "pause", "volume"}
                            or not isinstance(video_id, str) or len(video_id) != 11
                            or any(ch not in "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-" for ch in video_id)):
                        await websocket.send_text(json.dumps({"type": "auth_required", "scope": "youtube_music", "message": "只有主持人或連麥者可以控制直播配樂。"}))
                        continue
                    try:
                        volume = float(packet.get("volume", 65))
                        if not math.isfinite(volume):
                            continue
                        volume = max(0.0, min(volume, 100.0))
                    except (TypeError, ValueError):
                        continue
                    if action == "volume":
                        current_music = room_meta.youtube_music
                        if not current_music or current_music.get("video_id") != video_id:
                            continue
                        # Preserve the play/pause state and its timestamp for late joiners.
                        room_meta.youtube_music = {**current_music, "volume": volume}
                        await manager.broadcast(room_id, json.dumps({
                            "type": "youtube_music", "action": "volume", "sender": sender,
                            "video_id": video_id, "volume": volume
                        }), exclude=websocket)
                        continue
                    try:
                        position = max(0.0, min(float(packet.get("time", 0)), 86400.0))
                    except (TypeError, ValueError):
                        position = 0.0
                    packet["time"] = position
                    packet["volume"] = volume
                    packet["mixed_audio"] = bool(packet.get("mixed_audio", False))
                    packet["sent_at"] = int(time.time() * 1000)
                    room_meta.youtube_music = packet
                    await manager.broadcast(room_id, json.dumps(packet), exclude=websocket)
                    continue

                if p_type == "cohost_hangup":
                    target_user = packet.get("target_user", sender)
                    if auth_username and target_user == auth_username and room_meta and target_user in room_meta.cohosts:
                        room_meta.cohosts.remove(target_user)
                        if target_user in room_meta.publishers:
                            room_meta.publishers.remove(target_user)
                        await manager.broadcast(room_id, json.dumps({
                            "type": "cohost_status_change",
                            "cohost": target_user,
                            "action": "stop"
                        }), exclude=None)
                    continue

                #new add by youzi
                if p_type == "pk_invite":
                    if not auth_username or not room_meta or room_meta.host_username != auth_username:
                        await manager.send_personal_message(websocket, {
                            "type": "error",
                            "message": "只有主講人可以發起 PK"
                        }, room_id)
                        continue

                    if get_pk_session_by_room(room_id):
                        await manager.send_personal_message(websocket, {
                            "type": "error",
                            "message": "目前已經在進行 PK"
                        }, room_id)
                        continue

                    target = (packet.get("target") or "").strip()
                    if not target or target == auth_username:
                        await manager.send_personal_message(websocket, {
                            "type": "error",
                            "message": "請輸入有效的對方主播帳號"
                        }, room_id)
                        continue

                    target_room_id = find_host_room(target)
                    if not target_room_id:
                        await manager.send_personal_message(websocket, {
                            "type": "error",
                            "message": "找不到該主播或對方目前不在直播間中"
                        }, room_id)
                        continue

                    if get_pk_session_by_room(target_room_id):
                        await manager.send_personal_message(websocket, {
                            "type": "error",
                            "message": "對方主播目前正在進行其他 PK"
                        }, room_id)
                        continue

                    # duration_seconds = max(10, int(packet.get("duration", 180)))
                    raw_duration = packet.get("duration_sec") or packet.get("duration") or 180
                    try:
                        duration_sec = int(raw_duration)
                    except (TypeError, ValueError):
                        duration_sec = 180
                    duration_sec = max(10, min(3600, duration_sec))

                    invite_data = {
                        "pk_id": str(uuid.uuid4())[:8],
                        "room_a": room_id,
                        "host_a": auth_username,
                        "room_b": target_room_id,
                        "host_b": target,
                        "duration": duration_sec,
                    }
                    pending_pk_invites[target] = invite_data

                    await manager.send_to_user(target_room_id, target, {
                        "type": "pk_invite",
                        "pk_id": invite_data["pk_id"],
                        "sender": auth_username,
                        "room_a": room_id,
                        "target": target,
                        "room_b": target_room_id,
                        "duration": duration_sec,
                    })
                    
                    continue

                if p_type == "pk_respond":
                    accepted = bool(packet.get("accepted"))
                    invite = pending_pk_invites.get(auth_username or "")
                    if not invite or invite.get("room_b") != room_id:
                        continue

                    pending_pk_invites.pop(auth_username, None)
                    challenger = invite["host_a"]
                    room_a = invite["room_a"]
                    opponent = invite["host_b"]
                    room_b = invite["room_b"]

                    if not accepted:
                        await manager.send_to_user(room_a, challenger, {
                            "type": "pk_declined",
                            "sender": opponent,
                            "room_b": room_b,
                            "target": challenger,
                        })
                        continue

                    # duration_seconds = max(10, int(packet.get("duration", invite.get("duration", 180))))
                    duration_sec = int((invite or {}).get("duration_sec") or packet.get("duration_sec") or invite.get("duration") or 180)
                    duration_sec = max(10, min(3600, duration_sec))
                    session = CrossRoomPKSession(
                        pk_id=invite["pk_id"],
                        room_a=room_a,
                        host_a=challenger,
                        room_b=room_b,
                        host_b=opponent,
                        scores={challenger: 0, opponent: 0},
                        ends_at=time.time() + duration_sec,
                        active=True,
                    )
                    active_pk_sessions[session.pk_id] = session
                    room_to_pk[room_a] = session.pk_id
                    room_to_pk[room_b] = session.pk_id

                    await broadcast_to_pk_rooms(session, {
                        "type": "pk_start",
                        "pk": build_cross_pk_payload(session),
                    })

                    # duration = int(invite.get("duration", 180))
                    asyncio.create_task(auto_finish_pk_after_delay(session.pk_id, duration_sec))
                    
                    continue

                if p_type == "pk_end":
                    session = get_pk_session_by_room(room_id)
                    if not session:
                        continue
                    if not auth_username or auth_username not in {session.host_a, session.host_b}:
                        await manager.send_personal_message(websocket, {
                            "type": "error",
                            "message": "只有參與 PK 的主講人可以結束 PK"
                        }, room_id)
                        continue

                    scores = dict(session.scores)
                    s1 = scores.get(session.host_a, 0)
                    s2 = scores.get(session.host_b, 0)
                    if s1 > s2:
                        winner = session.host_a
                    elif s2 > s1:
                        winner = session.host_b
                    else:
                        winner = "draw"

                    session.active = False
                    session.ends_at = None
                    room_to_pk.pop(session.room_a, None)
                    room_to_pk.pop(session.room_b, None)

                    await broadcast_to_pk_rooms(session, {
                        "type": "pk_result",
                        "pk_id": session.pk_id,
                        "room_a": session.room_a,
                        "host_a": session.host_a,
                        "room_b": session.room_b,
                        "host_b": session.host_b,
                        "scores": scores,
                        "winner": winner,
                        "pk": build_cross_pk_payload(session),
                    })
                    continue
                #new add by youzi end

            except Exception:
                continue

            # Echo accepted gifts to the sender only after server-side validation.
            await manager.broadcast(room_id, json.dumps(packet), exclude=None if p_type == "action_notice" else websocket)

    except WebSocketDisconnect:
        pass
    finally:
        await cleanup_room_connection(room_id, websocket, current_sender, auth_username)
