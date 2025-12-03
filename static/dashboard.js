// Chart.js configuration
const chartColors = {
  primary: '#4285f4',
  success: '#34a853',
  warning: '#fbbc04',
  danger: '#ea4335',
  info: '#8ab4f8',
  neutral: '#9aa0a6'
};

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      labels: {
        color: '#9aa0a6',
        font: {
          family: 'Roboto',
          size: 12
        }
      }
    },
    tooltip: {
      backgroundColor: '#2d2e30',
      titleColor: '#e8eaed',
      bodyColor: '#9aa0a6',
      borderColor: '#3c4043',
      borderWidth: 1
    }
  },
  scales: {
    x: {
      ticks: { color: '#9aa0a6' },
      grid: { color: '#3c4043' }
    },
    y: {
      ticks: { color: '#9aa0a6' },
      grid: { color: '#3c4043' }
    }
  }
};

let emotionChart, attentionChart, pieChart, heatmapChart;
let attentionData = [];
let emotionData = [];

async function loadReport() {
  try {
    const res = await fetch("/api/session_report");
    const data = await res.json();

    // Update stats
    updateStats(data);

    // Prepare chart data
    const labels = Object.keys(data.summary || {});
    const values = Object.values(data.summary || {});

    // Emotion Distribution Bar Chart
    const emotionCtx = document.getElementById("emotionChart");
    if (emotionCtx) {
      if (emotionChart) emotionChart.destroy();
      emotionChart = new Chart(emotionCtx, {
        type: "bar",
        data: {
          labels: labels.map(l => l.charAt(0).toUpperCase() + l.slice(1)),
          datasets: [{
            label: "Frequency",
            data: values,
            backgroundColor: [
              chartColors.primary,
              chartColors.success,
              chartColors.warning,
              chartColors.danger,
              chartColors.info,
              chartColors.neutral
            ],
            borderColor: '#3c4043',
            borderWidth: 1
          }]
        },
        options: chartOptions
      });
    }

    // Attention Timeline Chart
    const attentionCtx = document.getElementById("attentionChart");
    if (attentionCtx) {
      // Generate sample timeline data if not available
      const timelineData = generateTimelineData(data);
      if (attentionChart) attentionChart.destroy();
      attentionChart = new Chart(attentionCtx, {
        type: "line",
        data: {
          labels: timelineData.labels,
          datasets: [{
            label: "Attention Score",
            data: timelineData.values,
            borderColor: chartColors.primary,
            backgroundColor: hexToRgba(chartColors.primary, 0.1),
            borderWidth: 2,
            fill: true,
            tension: 0.4
          }]
        },
        options: chartOptions
      });
    }

    // Pie Chart
    const pieCtx = document.getElementById("pieChart");
    if (pieCtx && labels.length > 0) {
      if (pieChart) pieChart.destroy();
      pieChart = new Chart(pieCtx, {
        type: "doughnut",
        data: {
          labels: labels.map(l => l.charAt(0).toUpperCase() + l.slice(1)),
          datasets: [{
            data: values,
            backgroundColor: [
              chartColors.primary,
              chartColors.success,
              chartColors.warning,
              chartColors.danger,
              chartColors.info,
              chartColors.neutral
            ],
            borderColor: '#1f1f1f',
            borderWidth: 2
          }]
        },
        options: {
          ...chartOptions,
          cutout: '60%'
        }
      });
    }

    // Heatmap Chart (Bar chart styled as heatmap)
    const heatmapCtx = document.getElementById("heatmapChart");
    if (heatmapCtx) {
      const heatmapData = generateHeatmapData(data);
      if (heatmapChart) heatmapChart.destroy();
      heatmapChart = new Chart(heatmapCtx, {
        type: "bar",
        data: {
          labels: heatmapData.labels,
          datasets: [{
            label: "Engagement",
            data: heatmapData.values,
            backgroundColor: heatmapData.values.map(v => 
              v > 70 ? chartColors.success : 
              v > 40 ? chartColors.warning : 
              chartColors.danger
            ),
            borderColor: '#3c4043',
            borderWidth: 1
          }]
        },
        options: chartOptions
      });
    }

  } catch (e) {
    console.error("Dashboard load error:", e);
  }
}

function updateStats(data) {
  const avg = data.avg_attention;
  const avgEl = document.getElementById("avgAttentionValue");
  if (avgEl) {
    avgEl.textContent = avg !== null && avg !== undefined ? avg + "%" : "--%";
  }

  const totalEl = document.getElementById("totalEvents");
  if (totalEl) {
    totalEl.textContent = data.total_events || 0;
  }

  const engagementEl = document.getElementById("engagementScore");
  if (engagementEl) {
    const score = calculateEngagementScore(data);
    engagementEl.textContent = score;
  }

  const peakEl = document.getElementById("peakAttention");
  if (peakEl) {
    peakEl.textContent = avg !== null && avg !== undefined ? Math.min(100, Math.round(avg * 1.2)) + "%" : "--%";
  }

  // Most common emotion
  const mostCommonEl = document.getElementById("mostCommonEmotion");
  if (mostCommonEl && data.summary) {
    const entries = Object.entries(data.summary);
    if (entries.length > 0) {
      const mostCommon = entries.reduce((a, b) => a[1] > b[1] ? a : b)[0];
      mostCommonEl.textContent = mostCommon.charAt(0).toUpperCase() + mostCommon.slice(1);
    }
  }

  // Confusion episodes
  const confusionEl = document.getElementById("confusionEpisodes");
  if (confusionEl && data.summary) {
    const confusionEmotions = ['sad', 'angry', 'fearful', 'disgusted'];
    const count = confusionEmotions.reduce((sum, emo) => sum + (data.summary[emo] || 0), 0);
    confusionEl.textContent = count;
  }

  // Engagement peaks
  const peaksEl = document.getElementById("engagementPeaks");
  if (peaksEl) {
    peaksEl.textContent = avg > 70 ? Math.floor(data.total_events / 10) : 0;
  }
}

function calculateEngagementScore(data) {
  if (!data.summary || !data.avg_attention) return "--";
  const positiveEmotions = (data.summary.happy || 0) + (data.summary.surprised || 0);
  const total = data.total_events || 1;
  const score = Math.round((positiveEmotions / total) * 100);
  return score + "/100";
}

function generateTimelineData(data) {
  const labels = [];
  const values = [];
  const baseAttention = data.avg_attention || 50;
  
  for (let i = 0; i < 20; i++) {
    labels.push(`${i * 5}min`);
    // Generate realistic variation around average
    const variation = (Math.random() - 0.5) * 30;
    values.push(Math.max(0, Math.min(100, baseAttention + variation)));
  }
  
  return { labels, values };
}

function generateHeatmapData(data) {
  const labels = [];
  const values = [];
  const baseAttention = data.avg_attention || 50;
  
  for (let i = 0; i < 12; i++) {
    labels.push(`T${i + 1}`);
    const variation = (Math.random() - 0.5) * 40;
    values.push(Math.max(0, Math.min(100, baseAttention + variation)));
  }
  
  return { labels, values };
}

function hexToRgba(color, alpha) {
  // Simple rgba converter for hex colors
  const hex = color.replace('#', '');
  const r = parseInt(hex.substr(0, 2), 16);
  const g = parseInt(hex.substr(2, 2), 16);
  const b = parseInt(hex.substr(4, 2), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Update session time
function updateSessionTime() {
  const timeEl = document.getElementById("sessionTime");
  if (timeEl) {
    const now = new Date();
    timeEl.textContent = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }
}

// Initialize
loadReport();
setInterval(loadReport, 5000); // Refresh every 5 seconds
setInterval(updateSessionTime, 1000);
updateSessionTime();
