let memiPassword = "";
const lockScreen = document.getElementById("lockScreen");
const appShell = document.querySelector(".app-shell");
const unlockForm = document.getElementById("unlockForm");
const passwordInput = document.getElementById("passwordInput");
const unlockError = document.getElementById("unlockError");

unlockForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const password = passwordInput.value;
  if (!password) return;
  const button = unlockForm.querySelector("button");
  button.disabled = true;
  unlockError.textContent = "";
  try {
    const response = await fetch("/api/unlock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) throw new Error(data.error || "Incorrect password.");
    memiPassword = password;
    passwordInput.value = "";
    lockScreen.hidden = true;
    appShell.hidden = false;
    document.getElementById("status").textContent = "Yes Boss, বলুন।";
  } catch (error) {
    unlockError.textContent = error.message || "Unable to unlock Memi.";
    passwordInput.select();
  } finally {
    button.disabled = false;
  }
});

const $ = (id) => document.getElementById(id);
const micButton = $("micButton");
const statusLine = $("status");
const conversation = $("conversation");
const messageInput = $("messageInput");
const languageSelect = $("language");
const voiceModeButton = $("voiceMode");

let recognition = null;
let voiceMode = true;
let isListening = false;
let history = [];
let requestBusy = false;

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onstart = () => {
    isListening = true;
    micButton.classList.add("listening");
    statusLine.textContent = "Listening… speak now";
  };
  recognition.onresult = (event) => {
    const spoken = event.results?.[0]?.[0]?.transcript?.trim();
    if (spoken) sendMessage(spoken, true);
  };
  recognition.onerror = (event) => {
    const messages = {
      "not-allowed": "Microphone permission was not granted. You can type instead.",
      "no-speech": "I didn't hear anything. Tap the mic and try again.",
      "network": "Speech recognition needs an internet connection. You can type instead."
    };
    statusLine.textContent = messages[event.error] || "Voice input stopped. Please try again.";
  };
  recognition.onend = () => {
    isListening = false;
    micButton.classList.remove("listening");
    if (statusLine.textContent === "Listening… speak now") statusLine.textContent = "Tap the microphone to speak";
  };
} else {
  micButton.disabled = true;
  micButton.title = "Voice recognition is not supported in this browser";
  statusLine.textContent = "Voice recognition is not supported here. You can type a message.";
}

function addMessage(role, text) {
  const empty = conversation.querySelector(".empty-state");
  if (empty) empty.remove();
  const item = document.createElement("p");
  item.className = "message " + role;
  const label = document.createElement("span");
  label.className = "speaker";
  label.textContent = role === "user" ? "YOU" : "MEMI";
  const body = document.createElement("span");
  body.textContent = text;
  item.append(label, body);
  conversation.appendChild(item);
  conversation.scrollTop = conversation.scrollHeight;
}

function speak(text) {
  if (!voiceMode || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = languageSelect.value;
  utterance.rate = 1;
  window.speechSynthesis.speak(utterance);
}

async function sendMessage(rawText, fromVoice = false) {
  const text = String(rawText || "").trim();
  if (!text || requestBusy) return;
  requestBusy = true;
  addMessage("user", text);
  messageInput.value = "";
  statusLine.textContent = "Memi is thinking…";
  const messages = [...history, { role: "user", content: text }].slice(-12);

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Memi-Password": memiPassword },
      body: JSON.stringify({ messages })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Memi couldn't answer right now.");
    const answer = String(data.reply || "").trim();
    if (!answer) throw new Error("Memi returned an empty answer. Please try again.");
    addMessage("assistant", answer);
    history = [...messages, { role: "assistant", content: answer }].slice(-12);
    statusLine.textContent = "Ready when you are";
    if (fromVoice || voiceMode) speak(answer);
  } catch (error) {
    const friendly = error.message || "Something went wrong. Please try again.";
    addMessage("assistant", friendly);
    statusLine.textContent = friendly;
  } finally {
    requestBusy = false;
  }
}

micButton.addEventListener("click", () => {
  if (!recognition || requestBusy) return;
  if (isListening) {
    recognition.stop();
    return;
  }
  recognition.lang = languageSelect.value;
  try { recognition.start(); }
  catch { statusLine.textContent = "Voice input is busy. Please wait a moment."; }
});

$("messageForm").addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage(messageInput.value, false);
});

$("clearButton").addEventListener("click", () => {
  history = [];
  conversation.replaceChildren();
  const empty = document.createElement("p");
  empty.className = "empty-state";
  empty.textContent = "Your conversation will appear here.";
  conversation.appendChild(empty);
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  statusLine.textContent = "Conversation cleared";
});

voiceModeButton.addEventListener("click", () => {
  voiceMode = !voiceMode;
  voiceModeButton.textContent = "Voice mode: " + (voiceMode ? "On" : "Off");
  voiceModeButton.setAttribute("aria-pressed", String(voiceMode));
  if (!voiceMode && "speechSynthesis" in window) window.speechSynthesis.cancel();
});

languageSelect.addEventListener("change", () => {
  if (recognition) recognition.lang = languageSelect.value;
});