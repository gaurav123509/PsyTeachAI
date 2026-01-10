let attentionLine, attentionCircle, emotionCircle;
let timeLabels = [];
let attentionValues = [];

function initCharts() {

  attentionLine = new Chart(document.getElementById("attentionLine"), {
    type: "line",
    data: {
      labels: timeLabels,
      datasets: [{
        label: "Attention %",
        data: attentionValues,
        borderColor: "#4285f4",
        tension: 0.4,
        fill: false
      }]
    }
  });

  attentionCircle = new Chart(document.getElementById("attentionCircle"), {
    type: "doughnut",
    data: {
      labels: ["Focused", "Lost"],
      datasets: [{
        data: [0, 100],
        backgroundColor: ["#34a853", "#ea4335"]
      }]
    },
    options: { cutout: "70%" }
  });

  emotionCircle = new Chart(document.getElementById("emotionCircle"), {
    type: "doughnut",
    data: {
      labels: ["Happy", "Neutral", "Confused"],
      datasets: [{
        data: [0,0,0],
        backgroundColor: ["#34a853", "#fbbc04", "#ea4335"]
      }]
    },
    options: { cutout: "70%" }
  });
}

async function updateDashboard() {
  const res = await fetch("/api/session_report");
  const data = await res.json();

  document.getElementById("avgAttention").textContent = data.avg_attention + "%";
  document.getElementById("totalEvents").textContent = data.total_events;
  document.getElementById("engagement").textContent = Math.round(data.avg_attention) + "/100";

  // Append only (NO overwrite)
  timeLabels.push(new Date().toLocaleTimeString());
  attentionValues.push(data.avg_attention);

  if (timeLabels.length > 15) {
    timeLabels.shift();
    attentionValues.shift();
  }

  attentionLine.update();

  attentionCircle.data.datasets[0].data = [
    data.avg_attention,
    100 - data.avg_attention
  ];
  attentionCircle.update();

  emotionCircle.data.datasets[0].data = [
    data.summary.happy || 0,
    data.summary.neutral || 0,
    (data.summary.sad || 0) + (data.summary.angry || 0)
  ];
  emotionCircle.update();
}

initCharts();
setInterval(updateDashboard, 4000);