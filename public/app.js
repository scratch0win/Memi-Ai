let memiPassword = "";
const lockScreen = document.getElementById("lockScreen");
const dashboard = document.getElementById("userDashboard");
const unlockForm = document.getElementById("unlockForm");
const passwordInput = document.getElementById("passwordInput");
const unlockError = document.getElementById("unlockError");
const $ = (id) => document.getElementById(id);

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
    dashboard.hidden = false;
    $("status").textContent = "Yes Boss, বলুন। Double-tap the orb to activate.";
    speak("Yes Boss, বলুন।");
  } catch (error) {
    unlockError.textContent = error.message || "Unable to unlock Memi.";
    passwordInput.select();
  } finally {
    button.disabled = false;
  }
});

const orb = $("voiceOrb");
const statusLine = $("status");
const conversation = $("conversation");
const messageInput = $("messageInput");
const languageSelect = $("language");
let recognition = null;
let listeningWanted = false;
let isListening = false;
let requestBusy = false;
let lastTapAt = 0;
let voiceMode = true;
let history = [];

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onstart = () => {
    isListening = true;
    orb.classList.add("active");
    orb.setAttribute("aria-pressed", "true");
    statusLine.textContent = "Memi is listening, Boss…";
  };
  recognition.onresult = (event) => {
    for (let i = event.resultIndex; i < event.results.length; i++) {
      if (!event.results[i].isFinal) continue;
      const spoken = event.results[i][0]?.transcript?.trim();
      if (spoken) handleVoiceCommand(spoken);
    }
  };
  recognition.onerror = (event) => {
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      listeningWanted = false;
      statusLine.textContent = "Boss, microphone permission দিন।";
    } else if (event.error === "network") {
      statusLine.textContent = "Boss, voice recognition needs an internet connection.";
    } else if (event.error !== "no-speech" && event.error !== "aborted") {
      statusLine.textContent = "Boss, voice input stopped. Double-tap to try again.";
    }
  };
  recognition.onend = () => {
    isListening = false;
    if (listeningWanted) {
      try { recognition.start(); }
      catch { window.setTimeout(() => {
        if (listeningWanted && !isListening) {
          try { recognition.start(); } catch {}
        }
      }, 500); }
    } else {
      orb.classList.remove("active");
      orb.setAttribute("aria-pressed", "false");
      statusLine.textContent = "Voice control is off. Double-tap the orb to start.";
    }
  };
} else {
  statusLine.textContent = "Boss, this browser does not support voice recognition. Try Chrome or type below.";
}

function addMessage(role, text) {
  const empty = conversation.querySelector(".empty-state");
  if (empty) empty.remove();
  const item = document.createElement("p");
  item.className = "message " + role;
  const label = document.createElement("span");
  label.className = "speaker";
  label.textContent = role === "user" ? "BOSS" : "MEMI";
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

function answerBoss(text) {
  addMessage("assistant", text);
  speak(text);
  statusLine.textContent = listeningWanted ? "Listening for your next command, Boss…" : "Ready, Boss.";
}

function toggleVoiceControl() {
  if (!recognition) {
    statusLine.textContent = "Boss, voice recognition is not supported in this browser.";
    return;
  }
  if (listeningWanted) {
    listeningWanted = false;
    recognition.stop();
    return;
  }
  listeningWanted = true;
  recognition.lang = languageSelect.value;
  statusLine.textContent = "Starting voice control…";
  try { recognition.start(); }
  catch {
    listeningWanted = false;
    statusLine.textContent = "Boss, microphone is busy. Please try again.";
  }
}

orb.addEventListener("click", () => {
  const now = Date.now();
  if (now - lastTapAt < 420) {
    lastTapAt = 0;
    toggleVoiceControl();
  } else {
    lastTapAt = now;
  }
});

async function handleVoiceCommand(spoken) {
  addMessage("user", spoken);
  const normalized = spoken.toLowerCase().replace(/[.,!?]/g, "").trim();

  if (/^(hello memi|হ্যালো মেমি|হ্যালো মেমি)$/.test(normalized)) {
    answerBoss("Yes Boss, বলুন।");
    return;
  }

  if (/(camera|ক্যামেরা|कैमरा|photo|ছবি তোলো|ভিডিও রেকর্ড|video record|whatsapp|হোয়াটসঅ্যাপ)/i.test(normalized)) {
    answerBoss("Boss, এই ফোনের Camera বা WhatsApp সরাসরি নিয়ন্ত্রণ করতে Memi-এর Native Android App এবং প্রয়োজনীয় system permission লাগবে। এই ওয়েব ড্যাশবোর্ড এখনো ওই কাজটি করতে পারে না।");
    return;
  }

  await sendMessage(spoken, true, true);
}

async function sendMessage(rawText, fromVoice = false, alreadyDisplayed = false) {
  const text = String(rawText || "").trim();
  if (!text || requestBusy) return;
  requestBusy = true;
  if (!alreadyDisplayed) addMessage("user", text);
  messageInput.value = "";
  statusLine.textContent = "Memi is thinking, Boss…";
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
    statusLine.textContent = listeningWanted ? "Listening for your next command, Boss…" : "Ready, Boss.";
    if (fromVoice || voiceMode) speak(answer);
  } catch (error) {
    const friendly = error.message || "Something went wrong. Please try again.";
    addMessage("assistant", "Boss, " + friendly);
    statusLine.textContent = friendly;
    if (fromVoice) speak("Boss, " + friendly);
  } finally {
    requestBusy = false;
  }
}

$("messageForm").addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage(messageInput.value, false);
});

$("clearButton").addEventListener("click", () => {
  history = [];
  conversation.replaceChildren();
  const empty = document.createElement("p");
  empty.className = "empty-state";
  empty.textContent = "Your commands and Memi's replies will appear here.";
  conversation.appendChild(empty);
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  statusLine.textContent = listeningWanted ? "Listening, Boss…" : "Ready, Boss.";
});

languageSelect.addEventListener("change", () => {
  if (recognition) recognition.lang = languageSelect.value;
});
