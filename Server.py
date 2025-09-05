import asyncio
import os
import websockets
import json
from collections import defaultdict, deque

PORT = int(os.getenv("PORT", "2024"))

USERS = {}  # websocket -> username
ROOMS = defaultdict(set)  # room -> set of websockets
MESSAGES = defaultdict(lambda: deque(maxlen=5))  # room -> last 5 messages


async def notify_room(room, message):
    """Send a message to all users in a room."""
    if room in ROOMS:
        dead_clients = []
        for user_ws in list(ROOMS[room]):
            try:
                await user_ws.send(json.dumps(message))
            except websockets.exceptions.ConnectionClosed:
                dead_clients.append(user_ws)
        for ws in dead_clients:
            await unregister(ws)


async def send_members(room):
    """Send updated member list to everyone in a room."""
    if room in ROOMS:
        members = [USERS[ws] for ws in ROOMS[room]]
        msg = {"type": "members", "members": members}
        await notify_room(room, msg)


async def broadcast_rooms():
    """Send updated room list to all connected clients."""
    rooms_list = {"type": "rooms", "rooms": list(ROOMS.keys())}
    dead_clients = []
    for ws in list(USERS.keys()):
        try:
            await ws.send(json.dumps(rooms_list))
        except websockets.exceptions.ConnectionClosed:
            dead_clients.append(ws)
    for ws in dead_clients:
        await unregister(ws)


async def register(ws, username, room):
    """Register a new user in a room."""
    if username in USERS.values():
        await ws.send(json.dumps({"type": "error", "message": "Username already taken"}))
        return False

    USERS[ws] = username
    ROOMS[room].add(ws)

    # Send last messages
    await ws.send(json.dumps({"type": "history", "messages": list(MESSAGES[room])}))

    # Notify room and broadcast rooms list
    await notify_room(room, {"type": "info", "message": f"{username} joined the room."})
    await broadcast_rooms()
    await send_members(room)
    return True


async def save_message(room, message):
    """Save message in room history."""
    MESSAGES[room].append(message)


async def unregister(ws):
    """Remove a user when they disconnect."""
    username = USERS.get(ws)
    if username:
        rooms_to_clean = []
        for room, clients in list(ROOMS.items()):
            if ws in clients:
                clients.remove(ws)
                await notify_room(room, {"type": "info", "message": f"{username} left the room."})
                await send_members(room)
                if not clients:
                    rooms_to_clean.append(room)
        for room in rooms_to_clean:
            del ROOMS[room]

        del USERS[ws]

    await broadcast_rooms()


async def handler(ws):
    try:
        async for msg in ws:
            data = json.loads(msg)

            # Join room
            if data["type"] == "join":
                username = data["username"]
                room = data["room"]
                await register(ws, username, room)

            # Send chat message
            elif data["type"] == "message":
                room = data["room"]
                username = USERS.get(ws, "Unknown")
                content = data["message"]
                msg_obj = {"type": "message", "username": username, "message": content}
                await save_message(room, msg_obj)
                await notify_room(room, msg_obj)

            # Leave room
            elif data["type"] == "leave":
                room = data["room"]
                username = USERS.get(ws, "Unknown")
                if ws in ROOMS[room]:
                    ROOMS[room].remove(ws)
                    await notify_room(room, {"type": "info", "message": f"{username} left the room."})
                    await send_members(room)
                    if not ROOMS[room]:
                        del ROOMS[room]
                if ws in USERS:
                    del USERS[ws]
                await broadcast_rooms()

            # List rooms
            elif data["type"] == "list_rooms":
                await ws.send(json.dumps({"type": "rooms", "rooms": list(ROOMS.keys())}))

    except websockets.exceptions.ConnectionClosed:
        pass
    finally:
        await unregister(ws)


async def main():
    print(f"Chat server started on ws://localhost:{PORT}")
    async with websockets.serve(handler, "0.0.0.0", PORT):
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
