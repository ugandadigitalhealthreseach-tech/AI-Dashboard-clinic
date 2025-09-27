// ===== GLOBALS =====
let OPENAI_API_KEY = localStorage.getItem("OPENAI_API_KEY") || "";

// ===== Set / Update API Key =====
function setApiKey() {
  const key = prompt("Enter your OpenAI API Key (sk-...)");
  if (key && key.startsWith("sk-")) {
    OPENAI_API_KEY = key.trim();
    localStorage.setItem("OPENAI_API_KEY", OPENAI_API_KEY);
    alert("✅ API Key set successfully!");
  } else {
    alert("⚠️ Invalid key format. Please enter a valid OpenAI API key.");
  }
}

document.getElementById("setKeyBtn")?.addEventListener("click", setApiKey);

// ===== Load Weekly Data from localStorage =====
function getWeeklyData() {
  const stored = localStorage.getItem("weeklyData");
  return stored ? JSON.parse(stored) : [];
}

// ===== Save Weekly Data =====
function saveWeeklyData(data) {
  localStorage.setItem("weeklyData", JSON.stringify(data));
}

// ===== Data Table Rendering =====
function renderDataTable() {
  const tbody = document.getElementById("dataTableBody");
  if (!tbody) return;

  const data = getWeeklyData();
  tbody.innerHTML = "";

  data.forEach(week => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${week.week}</td>
      <td>${week.totalPatients}</td>
      <td>${week.opd}</td>
      <td>${week.ipd}</td>
      <td>${week.avgStay}</td>
      <td>${week.conditions.join(", ")}</td>
    `;
    tbody.appendChild(row);
  });
}

// ===== Dashboard: KPIs and Charts =====
function loadDashboard() {
  const data = getWeeklyData();
  if (!data.length) return;

  const totalPatients = data.reduce((sum, w) => sum + w.totalPatients, 0);
  const totalOpd = data.reduce((sum, w) => sum + w.opd, 0);
  const totalIpd = data.reduce((sum, w) => sum + w.ipd, 0);
  const avgStay = data.reduce((sum, w) => sum + w.avgStay, 0) / data.length;

  document.getElementById("totalPatients").textContent = totalPatients;
  document.getElementById("opdPatients").textContent = totalOpd;
  document.getElementById("ipdPatients").textContent = totalIpd;
  document.getElementById("avgStay").textContent = avgStay.toFixed(1);

  renderTrendChart(data);
  renderConditionChart(data);
  renderOpdIpdChart(totalOpd, totalIpd);
}

// ===== Charts =====
function renderTrendChart(data) {
  const ctx = document.getElementById("trendChart")?.getContext("2d");
  if (!ctx) return;

  new Chart(ctx, {
    type: "line",
    data: {
      labels: data.map(w => w.week),
      datasets: [
        { label: "Total Patients", data: data.map(w => w.totalPatients), borderColor: "blue", fill: false },
        { label: "OPD", data: data.map(w => w.opd), borderColor: "green", fill: false },
        { label: "IPD", data: data.map(w => w.ipd), borderColor: "red", fill: false }
      ]
    }
  });
}

function renderConditionChart(data) {
  const ctx = document.getElementById("conditionChart")?.getContext("2d");
  if (!ctx) return;

  const allConditions = data.flatMap(w => w.conditions);
  const counts = {};
  allConditions.forEach(c => counts[c] = (counts[c] || 0) + 1);

  new Chart(ctx, {
    type: "pie",
    data: { labels: Object.keys(counts), datasets: [{ data: Object.values(counts) }] }
  });
}

function renderOpdIpdChart(opd, ipd) {
  const ctx = document.getElementById("opdIpdChart")?.getContext("2d");
  if (!ctx) return;

  new Chart(ctx, {
    type: "doughnut",
    data: { labels: ["OPD", "IPD"], datasets: [{ data: [opd, ipd] }] }
  });
}

// ===== Buttons: Load / Export JSON =====
document.getElementById("loadJsonBtn")?.addEventListener("click", () => {
  try {
    const input = document.getElementById("jsonInput").value;
    const data = JSON.parse(input);
    saveWeeklyData(data);
    renderDataTable();
    alert("✅ JSON data loaded successfully!");
  } catch (err) {
    alert("❌ Invalid JSON format");
  }
});
// ===== Refresh Dashboard Button =====
document.getElementById("refreshDashboardBtn")?.addEventListener("click", ()=>{
  ["trendChart","conditionChart","opdIpdChart"].forEach(id=>{
    const oldCanvas = document.getElementById(id);
    if(!oldCanvas) return;
    const parent = oldCanvas.parentNode;
    const newCanvas = document.createElement("canvas");
    newCanvas.id = id;
    parent.replaceChild(newCanvas,oldCanvas);
  });
  loadDashboard();
});
document.getElementById("exportJsonBtn")?.addEventListener("click", () => {
  const data = getWeeklyData();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "weeklyData.json";
  a.click();
});

// ===== AI FUNCTION =====
async function askAI(prompt = null, dataset = null) {
  if (!OPENAI_API_KEY) throw new Error("❌ No API Key set. Click 'Set/OpenAI Key' first.");

  const bodyContent = {
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: "You are a healthcare data analyst. Provide safe, professional insights." },
      { role: "user", content: dataset ? `Analyze this dataset:\n${JSON.stringify(dataset, null, 2)}` : prompt }
    ],
    temperature: 0.4
  };

  const resp = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${OPENAI_API_KEY}` },
    body: JSON.stringify(bodyContent)
  });

  const data = await resp.json();
  if (data.error) throw new Error(data.error.message);
  return data.choices[0].message.content;
}

// ===== AI DATASET ANALYSIS BUTTON =====
document.getElementById("analyzeJsonBtn")?.addEventListener("click", async () => {
  const output = document.getElementById("aiOutput");
  if (!output) return;

  const dataset = getWeeklyData();
  if (!dataset.length) {
    output.textContent = "❌ No dataset available for analysis.";
    return;
  }

  output.textContent = "⏳ AI analyzing dataset…";
  try {
    const text = await askAI(null, dataset);
    output.textContent = text;
  } catch (err) {
    output.textContent = "❌ " + err.message;
  }
});

// ===== AI CUSTOM PROMPT BUTTON =====
document.getElementById("aiPromptBtn")?.addEventListener("click", async () => {
  const output = document.getElementById("aiOutputPrompt");
  const prompt = document.getElementById("aiPrompt")?.value.trim();
  if (!prompt) {
    alert("Please enter a prompt.");
    return;
  }

  output.textContent = "⏳ AI thinking…";
  try {
    const text = await askAI(prompt);
    output.textContent = text;
  } catch (err) {
    output.textContent = "❌ " + err.message;
  }
});

// ===== CLEAR BUTTONS =====
document.getElementById("clearBtn")?.addEventListener("click", () => {
  const output = document.getElementById("aiOutput");
  if (output) output.textContent = "";
});

document.getElementById("clearPromptBtn")?.addEventListener("click", () => {
  const output = document.getElementById("aiOutputPrompt");
  if (output) output.textContent = "";
});

// ===== INIT ON LOAD =====
document.addEventListener("DOMContentLoaded", () => {
  if (document.getElementById("dataTableBody")) renderDataTable();
  if (document.getElementById("totalPatients")) loadDashboard();
});
