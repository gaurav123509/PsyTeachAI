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

// Load models
async function loadModels() {
  console.log("Loading models...");
  await faceapi.nets.tinyFaceDetector.loadFromUri("/models");
  await faceapi.nets.faceExpressionNet.loadFromUri("/models");
  console.log("Models loaded.");
}

// Start camera
async function startCamera() {
  const stream = await navigator.mediaDevices.getUserMedia({ video: true });
  video.srcObject = stream;
}

// Map emotion to teaching guidance
function modeFromEmotion(e) {
  switch (e) {
    case "happy":
      return "Go faster & add advanced examples.";
    case "sad":
      return "Motivate & simplify explanation.";
    case "angry":
      return "Stay calm, repeat step-by-step.";
    case "fearful":
      return "Boost confidence, go slow.";
    case "disgusted":
      return "Use a fresh example & re-explain.";
    case "surprised":
      return "Good time to go a bit deeper.";
    case "neutral":
      return "Normal explanation.";
    case "no-face":
      return "Student not visible.";
    default:
      return "Normal explanation.";
  }
}

// Compute attention 0–100
function computeAttentionScore(emotion, expressions) {
  if (emotion === "no-face") return 0;
  const base = Math.round((expressions[emotion] || 0) * 100);
  let score = base;

  if (["happy", "surprised", "neutral"].includes(emotion)) score += 10;
  if (["sad", "angry", "fearful", "disgusted"].includes(emotion)) score -= 15;

  if (score < 0) score = 0;
  if (score > 100) score = 100;
  return score;
}

// Log to UI + backend
function sendLog(emotion, attention) {
  const time = new Date().toLocaleTimeString();
  const item = document.createElement("div");
  item.className = "log-item";
  item.textContent = `[${time}] ${emotion} — Attention: ${attention}%`;
  logList.prepend(item);

  fetch("/api/log_emotion", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ emotion, attention })
  }).catch(() => {});
}

// Update fake tiles (Google Meet style, even if single student)
function updateTiles(emotion, attention) {
  if (!tilesContainer) return;
  tilesContainer.innerHTML = "";

  const div = document.createElement("div");
  div.className = "tile";

  let borderColor = "#22c55e"; // green
  if (attention < 40) borderColor = "#ef4444";
  else if (attention < 70) borderColor = "#eab308";

  div.style.borderColor = borderColor;
  div.innerHTML = `
    <h3>Student 1</h3>
    <div class="emotion">Emotion: <b>${emotion}</b></div>
    <div class="attention">Attention: <b>${attention}%</b></div>
  `;
  tilesContainer.appendChild(div);
}

// Main detection loop (single face)
async function detectLoop() {
  if (detectTimer) clearInterval(detectTimer);

  detectTimer = setInterval(async () => {
    if (!running) return;

    const result = await faceapi
      .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
      .withFaceExpressions();

    if (!result || !result.expressions) {
      // No face
      emotionBadge.textContent = "No Face";
      currentEmotionText.textContent = "no-face";
      attentionScoreEl.textContent = "0%";
      teachingMode.textContent = modeFromEmotion("no-face");
      confusionAlert.style.display = "none";
      if (tilesContainer) tilesContainer.innerHTML = "";
      sendLog("no-face", 0);
      return;
    }

    const expressions = result.expressions;
    const emotion = Object.keys(expressions).reduce((a, b) =>
      expressions[a] > expressions[b] ? a : b
    );

    const attention = computeAttentionScore(emotion, expressions);
    const mode = modeFromEmotion(emotion);

    emotionBadge.textContent = emotion.toUpperCase();
    currentEmotionText.textContent = emotion;
    attentionScoreEl.textContent = `${attention}%`;
    teachingMode.textContent = mode;

    const confusedEmotions = ["sad", "angry", "fearful", "disgusted"];
    if (confusedEmotions.includes(emotion)) {
      confusionAlert.style.display = "block";
    } else {
      confusionAlert.style.display = "none";
    }

    updateTiles(emotion, attention);
    sendLog(emotion, attention);
  }, 900);
}

// Buttons
document.getElementById("startBtn").addEventListener("click", () => {
  running = true;
  emotionBadge.textContent = "Detecting...";
});

document.getElementById("stopBtn").addEventListener("click", () => {
  running = false;
  emotionBadge.textContent = "Stopped";
});

// Init
(async function init() {
  await loadModels();
  await startCamera();
  await detectLoop();
})();