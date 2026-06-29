import { availableModels, initializeEngine, runAgenticLoop } from "./agent.js";

/*************** UI logic ***************/
async function onMessageSend() {
  const raw = document.getElementById("messages-input").value.trim();
  const errorEl = document.getElementById("json-error");

  let parsedMessages;
  try {
    parsedMessages = JSON.parse(raw);
    if (!Array.isArray(parsedMessages)) throw new Error("must be an array");
    errorEl.classList.add("hidden");
  } catch (e) {
    errorEl.textContent = "Invalid JSON: " + e.message;
    errorEl.classList.remove("hidden");
    return;
  }

  document.getElementById("send").disabled = true;

  const responseBox = document.getElementById("response-box");
  responseBox.textContent = "";

  const toolsEnabled = document.getElementById("tools-enabled").checked;

  try {
    const { log, finalMessage, conversationHistory } = await runAgenticLoop(parsedMessages, toolsEnabled);
    const logText = JSON.stringify({ log, finalMessage }, null, 2);
    responseBox.textContent = logText;
    document.getElementById("messages-input").value = JSON.stringify(conversationHistory, null, 2);
    const copyBtn = document.getElementById("copy-log");
    copyBtn.disabled = false;
    copyBtn.onclick = () => navigator.clipboard.writeText(logText);
  } catch (err) {
    console.log(err);
    responseBox.textContent = "Error: " + err.message;
  }

  document.getElementById("send").disabled = false;
}

/*************** UI binding ***************/
fetch("./default-messages.json")
  .then((r) => r.json())
  .then((data) => {
    document.getElementById("messages-input").value = JSON.stringify(data, null, 2);
  });

availableModels.forEach((modelId) => {
  const option = document.createElement("option");
  option.value = modelId;
  option.textContent = modelId;
  document.getElementById("model-selection").appendChild(option);
});
document.getElementById("model-selection").value = availableModels[3];
document.getElementById("download").addEventListener("click", function () {
  const modelId = document.getElementById("model-selection").value;
  const statusEl = document.getElementById("download-status");
  statusEl.classList.remove("hidden");
  initializeEngine(modelId, (text) => { statusEl.textContent = text; })
    .then(() => { document.getElementById("send").disabled = false; });
});
document.getElementById("send").addEventListener("click", function () {
  onMessageSend();
});
