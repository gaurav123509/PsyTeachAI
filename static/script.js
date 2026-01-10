const video = document.getElementById("camera");
const emotionBadge = document.getElementById("badgeText");
const currentEmotionText = document.getElementById("currentEmotionText");
const teachingMode = document.getElementById("teachingMode");
const attentionScoreEl = document.getElementById("attentionScore");
const logList = document.getElementById("logList");
const confusionAlert = document.getElementById("confusionAlert");
const tilesContainer = document.getElementById("tilesContainer");

let running = false;
let detectTimer = null;

/* ------------------ LOAD MODELS ------------------ */
async function loadModels() {
  await faceapi.nets.tinyFaceDetector.loadFromUri("/models");
  await faceapi.nets.faceExpressionNet.loadFromUri("/models");
}

/* ------------------ CAMERA ------------------ */
async function startCamera() {
  const stream = await navigator.mediaDevices.getUserMedia({ video: true });
  video.srcObject = stream;
}

/* ------------------ TEACHING MODE ------------------ */
function modeFromEmotion(e) {
  const map = {
    happy: "Go faster & add advanced examples.",
    sad: "Motivate & simplify explanation.",
    angry: "Stay calm, repeat step-by-step.",
    fearful: "Boost confidence, go slow.",
    disgusted: "Use fresh example & re-explain.",
    surprised: "Good time to go deeper.",
    neutral: "Normal explanation.",
    "no-face": "Student not visible."
  };
  return map[e] || "Normal explanation.";
}

/* ------------------ ATTENTION ------------------ */
function computeAttentionScore(emotion, expressions) {
  if (emotion === "no-face") return 0;

  let score = Math.round((expressions[emotion] || 0) * 100);
  if (["happy", "surprised", "neutral"].includes(emotion)) score += 10;
  if (["sad", "angry", "fearful", "disgusted"].includes(emotion)) score -= 15;

  return Math.max(0, Math.min(100, score));
}

/* ------------------ LOGGING ------------------ */
function sendLog(emotion, attention) {
  const time = new Date().toLocaleTimeString();
  const item = document.createElement("div");
  item.className = "log-item";
  item.textContent = `[${time}] ${emotion} — ${attention}%`;
  logList.prepend(item);

  fetch("/api/log_emotion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ emotion, attention })
  }).catch(() => {});
}

/* ------------------ STUDENT TILE ------------------ */
function updateTiles(emotion, attention) {
  if (!tilesContainer) return;
  tilesContainer.innerHTML = "";

  const div = document.createElement("div");
  div.className = "tile";
  div.style.borderColor =
    attention < 40 ? "#ef4444" : attention < 70 ? "#eab308" : "#22c55e";

  div.innerHTML = `
    <h3>Student</h3>
    <div>Emotion: <b>${emotion}</b></div>
    <div>Attention: <b>${attention}%</b></div>
  `;
  tilesContainer.appendChild(div);
}

/* ------------------ DETECTION LOOP ------------------ */
async function detectLoop() {
  if (detectTimer) clearInterval(detectTimer);

  detectTimer = setInterval(async () => {
    if (!running) return;

    const result = await faceapi
      .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
      .withFaceExpressions();

    if (!result) {
      emotionBadge.textContent = "NO FACE";
      attentionScoreEl.textContent = "0%";
      teachingMode.textContent = modeFromEmotion("no-face");
      confusionAlert.style.display = "none";
      updateTiles("no-face", 0);
      sendLog("no-face", 0);
      return;
    }

    const expressions = result.expressions;
    const emotion = Object.keys(expressions).reduce((a, b) =>
      expressions[a] > expressions[b] ? a : b
    );

    const attention = computeAttentionScore(emotion, expressions);

    emotionBadge.textContent = emotion.toUpperCase();
    currentEmotionText.textContent = emotion;
    attentionScoreEl.textContent = `${attention}%`;
    teachingMode.textContent = modeFromEmotion(emotion);

    confusionAlert.style.display =
      ["sad", "angry", "fearful", "disgusted"].includes(emotion)
        ? "block"
        : "none";

    updateTiles(emotion, attention);
    sendLog(emotion, attention);
  }, 1000);
}

/* ------------------ BUTTONS (SESSION SAFE) ------------------ */
document.getElementById("startBtn").onclick = async () => {
  await fetch("/api/start_session", { method: "POST" });
  running = true;
  emotionBadge.textContent = "DETECTING...";
};

document.getElementById("stopBtn").onclick = async () => {
  await fetch("/api/stop_session", { method: "POST" });
  running = false;
  emotionBadge.textContent = "STOPPED";
};

/* ------------------ INIT ------------------ */
(async function init() {
  await loadModels();
  await startCamera();
  detectLoop();
})();