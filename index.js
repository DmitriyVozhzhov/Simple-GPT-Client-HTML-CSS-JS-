const $ = (sel) => document.querySelector(sel);
const apiKeyInput = $("#apiKey");
const rememberKey = $("#rememberKey");
const modelSelect = $("#model");
const promptInput = $("#prompt");
const sendBtn = $("#sendBtn");
const clearBtn = $("#clearBtn");
const testBtn = $("#testBtn");
const copyBtn = $("#copyBtn");
const out = $("#output");
const raw = $("#raw");
const status = $("#status");
const runStatus = $("#runStatus");
const clearHistoryBtn = $("#clearHistoryBtn");
const historyBox = $("#historyBox");

// Load saved key
const saved = localStorage.getItem("openai_key");
if (saved) {
  apiKeyInput.value = atob(saved);
  rememberKey.checked = true;
  status.textContent = "🔑 Ключ завантажено з браузера";
} else {
  status.textContent = "⎔ Готово";
}

// Load conversation history (last 10 messages)
let history = JSON.parse(localStorage.getItem("gpt_history") || "[]");
renderHistory();

function renderHistory() {
  historyBox.innerHTML = "";
  history.forEach((msg) => {
    const div = document.createElement("div");
    div.className = `msg ${msg.role}`;
    div.textContent = `${msg.role === "user" ? "👤" : "🤖"} ${msg.content}`;
    historyBox.appendChild(div);
  });
}

rememberKey.addEventListener("change", () => {
  if (!rememberKey.checked) {
    localStorage.removeItem("openai_key");
  } else if (apiKeyInput.value) {
    localStorage.setItem("openai_key", btoa(apiKeyInput.value));
  }
});

apiKeyInput.addEventListener("input", () => {
  if (rememberKey.checked) {
    localStorage.setItem("openai_key", btoa(apiKeyInput.value));
  }
});

clearBtn.addEventListener("click", () => {
  promptInput.value = "";
  out.textContent = "";
  raw.textContent = "";
  runStatus.textContent = "";
});

clearHistoryBtn.addEventListener("click", () => {
  history = [];
  localStorage.removeItem("gpt_history");
  renderHistory();
  runStatus.textContent = "Історію очищено";
  runStatus.className = "status ok";
  setTimeout(() => (runStatus.textContent = ""), 1200);
});

copyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(out.textContent || "");
    runStatus.textContent = "✓ Скопійовано";
    runStatus.className = "status ok";
    setTimeout(() => (runStatus.textContent = ""), 1200);
  } catch (e) {
    runStatus.textContent = "Не вдалося скопіювати";
    runStatus.className = "status err";
  }
});

testBtn.addEventListener("click", () => {
  promptInput.value =
    "Придумай 3 жарти про програмістів українською, без образ.";
});

async function callOpenAI(prompt) {
  const key = apiKeyInput.value.trim();
  const model = modelSelect.value;
  if (!key) throw new Error("Вкажи OpenAI API ключ.");

  const body = {
    model,
    input: [...history, { role: "user", content: prompt }],
  };

  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`HTTP ${res.status}: ${txt}`);
  }

  const data = await res.json();
  let text = data.output_text;
  if (!text && Array.isArray(data.output)) {
    try {
      const chunks = data.output
        .flatMap((o) => (Array.isArray(o.content) ? o.content : []))
        .filter((c) => c && (c.type === "output_text" || c.type === "text"))
        .map((c) => c.text || "")
        .join("");
      text = chunks || "";
    } catch (e) {
      text = "";
    }
  }
  return { text: text || "", raw: data };
}

async function run() {
  const prompt = promptInput.value.trim();
  if (!prompt) {
    runStatus.textContent = "Введи запит";
    runStatus.className = "status err";
    return;
  }
  sendBtn.disabled = true;
  runStatus.textContent = "Генерація…";
  runStatus.className = "status";
  out.textContent = "";
  raw.textContent = "";
  try {
    const { text, raw: data } = await callOpenAI(prompt);
    out.textContent = text || "[порожня відповідь]";
    raw.textContent = JSON.stringify(data, null, 2);
    runStatus.textContent = "Готово";
    runStatus.className = "status ok";

    // update history (user + assistant)
    history.push({ role: "user", content: prompt });
    history.push({ role: "assistant", content: text });
    history = history.slice(-10);
    localStorage.setItem("gpt_history", JSON.stringify(history));
    renderHistory();
  } catch (err) {
    out.textContent = "";
    raw.textContent = String(err);
    runStatus.textContent = "Помилка";
    runStatus.className = "status err";
  } finally {
    sendBtn.disabled = false;
  }
}

sendBtn.addEventListener("click", run);
promptInput.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
    run();
  }
});
