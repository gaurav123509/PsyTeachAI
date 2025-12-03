from flask import Flask, render_template, request, jsonify, send_from_directory
import os, json
from datetime import datetime

app = Flask(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
REPORTS_DIR = os.path.join(BASE_DIR, "reports")
DATA_FILE = os.path.join(REPORTS_DIR, "session_report.json")

emotion_log = []


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/dashboard")
def dashboard():
    return render_template("dashboard.html")


@app.route("/models/<path:filename>")
def serve_models(filename):
    return send_from_directory(os.path.join(BASE_DIR, "models"), filename)


@app.route("/api/log_emotion", methods=["POST"])
def log_emotion():
    data = request.get_json(force=True) or {}
    emotion = data.get("emotion")
    attention = data.get("attention")

    if not emotion:
        return jsonify({"status": "error", "message": "no emotion"}), 400

    entry = {
        "emotion": emotion,
        "attention": float(attention) if attention is not None else None,
        "timestamp": datetime.utcnow().isoformat()
    }
    emotion_log.append(entry)
    save_report()
    return jsonify({"status": "ok"})


@app.route("/api/session_report")
def session_report():
    summary = {}
    total_score = 0.0
    score_count = 0

    for item in emotion_log:
        e = item["emotion"]
        summary[e] = summary.get(e, 0) + 1
        a = item.get("attention")
        if isinstance(a, (int, float)):
            total_score += a
            score_count += 1

    avg_attention = round(total_score / score_count, 1) if score_count else None

    return jsonify({
        "summary": summary,
        "avg_attention": avg_attention,
        "total_events": len(emotion_log)
    })


def save_report():
    os.makedirs(REPORTS_DIR, exist_ok=True)
    summary = {}
    total_score = 0.0
    score_count = 0

    for item in emotion_log:
        e = item["emotion"]
        summary[e] = summary.get(e, 0) + 1
        a = item.get("attention")
        if isinstance(a, (int, float)):
            total_score += a
            score_count += 1

    avg_attention = round(total_score / score_count, 1) if score_count else None

    payload = {
        "updated_at": datetime.utcnow().isoformat() + "Z",
        "summary": summary,
        "avg_attention": avg_attention,
        "total_events": len(emotion_log)
    }

    with open(DATA_FILE, "w") as f:
        json.dump(payload, f, indent=2)


if __name__ == "__main__":
    app.run(debug=True)