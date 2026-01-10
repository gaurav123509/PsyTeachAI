from flask import Flask, render_template, request, jsonify, send_from_directory
from flask_socketio import SocketIO, join_room, leave_room, emit
import os, json, uuid
from datetime import datetime

app = Flask(__name__)
app.config["SECRET_KEY"] = "psyteach-secret"

socketio = SocketIO(app, cors_allowed_origins="*")

# ---------------- PATHS ----------------Hindi
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
REPORTS_DIR = os.path.join(BASE_DIR, "reports")

# ---------------- SESSION STATE ----------------
current_session_id = None
session_logs = {}   # { session_id: [emotion entries] }

# ---------------- ROUTES ----------------

@app.route("/")
def home():
    return render_template("index.html")


@app.route("/dashboard")
def dashboard():
    return render_template("dashboard.html")


# 🔗 CREATE MEETING
@app.route("/create-meeting")
def create_meeting():
    room_id = str(uuid.uuid4())[:8]
    return jsonify({
        "room_id": room_id,
        "meeting_link": f"/meeting/{room_id}"
    })


# 🎥 MEETING PAGE
@app.route("/meeting/<room_id>")
def meeting(room_id):
    return render_template("meeting.html", room_id=room_id)


# ▶️ START SESSION (Emotion AI)
@app.route("/api/start_session", methods=["POST"])
def start_session():
    global current_session_id
    current_session_id = str(uuid.uuid4())
    session_logs[current_session_id] = []
    return jsonify({"session_id": current_session_id})


# 📦 MODELS
@app.route("/models/<path:filename>")
def serve_models(filename):
    return send_from_directory(os.path.join(BASE_DIR, "models"), filename)


# 🧠 LOG EMOTION
@app.route("/api/log_emotion", methods=["POST"])
def log_emotion():
    if not current_session_id:
        return jsonify({"error": "session not started"}), 400

    data = request.get_json(force=True)
    entry = {
        "emotion": data["emotion"],
        "attention": data.get("attention"),
        "timestamp": datetime.utcnow().isoformat()
    }

    session_logs[current_session_id].append(entry)
    save_report(current_session_id)
    return jsonify({"ok": True})


# 📊 DASHBOARD
@app.route("/api/session_report")
def session_report():
    if not current_session_id:
        return jsonify({"summary": {}, "avg_attention": None, "total_events": 0})

    logs = session_logs[current_session_id]
    summary, total, count = {}, 0, 0

    for l in logs:
        e = l["emotion"]
        summary[e] = summary.get(e, 0) + 1
        if isinstance(l["attention"], (int, float)):
            total += l["attention"]
            count += 1

    avg = round(total / count, 1) if count else None
    return jsonify({
        "summary": summary,
        "avg_attention": avg,
        "total_events": len(logs)
    })


def save_report(session_id):
    os.makedirs(REPORTS_DIR, exist_ok=True)
    with open(os.path.join(REPORTS_DIR, f"{session_id}.json"), "w") as f:
        json.dump(session_logs[session_id], f, indent=2)


# ================= SOCKET.IO (MEETING ENGINE) =================

@socketio.on("join-room")
def join_meeting(data):
    room = data["room"]
    user = data["user"]
    join_room(room)
    emit("user-joined", user, room=room, include_self=False)


@socketio.on("signal")
def signal(data):
    emit("signal", data, room=data["room"], include_self=False)


@socketio.on("leave-room")
def leave_meeting(data):
    leave_room(data["room"])
    emit("user-left", data["user"], room=data["room"])


# ---------------- RUN ----------------
if __name__ == "__main__":
    socketio.run(app, debug=True)