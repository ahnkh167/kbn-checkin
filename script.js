const card = document.querySelector(".checkin-card");
const form = document.querySelector("#checkinForm");
const nameInput = document.querySelector("#nameInput");
const emailInput = document.querySelector("#emailInput");
const phoneInput = document.querySelector("#phoneInput");
const occupationInput = document.querySelector("#occupationInput");
const affiliationInput = document.querySelector("#affiliationInput");
const connectionInput = document.querySelector("#connectionInput");
const newsConsentInput = document.querySelector("#newsConsentInput");
const speechText = document.querySelector("#speechText");
const statusText = document.querySelector("#statusText");
const startVoice = document.querySelector("#startVoice");
const submitButton = form.querySelector("button");
const ttsAudio = new Audio();

const avaAudio = {
  welcome: "./tts_ava_welcome.mp3",
  email: "./tts_ava_email.mp3",
  phone: "./tts_ava_phone.mp3",
  occupation: "./tts_ava_occupation.mp3",
  affiliation: "./tts_ava_affiliation.mp3",
  ready: "./tts_ava_ready.mp3",
  saved: "./tts_ava_saved.mp3",
  error: "./tts_ava_error.mp3",
};

const messages = {
  welcome: "Welcome to Korean Business Network. Please complete the guest book.",
  name: "Thank you. Please enter your email address.",
  email: "Great. Please enter your phone number.",
  phone: "Thank you. Please select your occupation.",
  occupation: "Please enter your workplace, business, or school name.",
  affiliation: "Almost finished. Please tell us what you would like to find at KBN.",
};

function setMood(message, state = "speaking") {
  speechText.textContent = message;
  statusText.textContent = state === "complete" ? "Check-in complete" : "AI receptionist is speaking";
  card.classList.add("speaking", "happy");

  window.clearTimeout(setMood.timer);
  setMood.timer = window.setTimeout(() => {
    card.classList.remove("speaking");
    statusText.textContent = state === "complete" ? "Guest record received" : "Waiting for guest information";
  }, 2600);
}

function chooseEnglishVoice() {
  if (!("speechSynthesis" in window)) return null;

  const voices = window.speechSynthesis.getVoices();
  const preferredVoiceNames = [
    "Ava",
    "Natural",
    "Premium",
    "Enhanced",
  ];

  return (
    voices.find(
      (voice) =>
        voice.lang === "en-US" &&
        preferredVoiceNames.some((name) => voice.name.toLowerCase().includes(name.toLowerCase()))
    ) ||
    voices.find(
      (voice) =>
        voice.lang.startsWith("en") &&
        preferredVoiceNames.some((name) => voice.name.toLowerCase().includes(name.toLowerCase()))
    ) ||
    voices.find((voice) => voice.lang === "en-US" && !voice.localService) ||
    voices.find((voice) => voice.lang === "en-US") ||
    voices.find((voice) => voice.lang.startsWith("en")) ||
    null
  );
}

function prepareSpeechText(message) {
  return message
    .replace(/Korean Business Network/g, "Korean Business Network,")
    .replace(/KBN/g, "K B N")
    .replace(/\. /g, ".   ")
    .replace(/\? /g, "?   ");
}

function speak(message, state) {
  setMood(message, state);

  const audioKey = state && avaAudio[state] ? state : null;
  if (audioKey) {
    window.speechSynthesis?.cancel();
    ttsAudio.src = avaAudio[audioKey];
    ttsAudio.currentTime = 0;
    ttsAudio.play();
    return;
  }

  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(prepareSpeechText(message));
  utterance.lang = "en-US";
  utterance.rate = 0.86;
  utterance.pitch = 1;
  utterance.volume = 0.95;

  const voice = chooseEnglishVoice();
  if (voice) utterance.voice = voice;

  utterance.onend = () => card.classList.remove("speaking");
  window.speechSynthesis.speak(utterance);
}

async function saveGuestRecord() {
  const response = await fetch("/api/checkin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: nameInput.value.trim(),
      email: emailInput.value.trim(),
      phone: phoneInput.value.trim(),
      occupation: occupationInput.value,
      affiliation: affiliationInput.value.trim(),
      kbnInterest: connectionInput.value,
      emailConsent: newsConsentInput.checked ? "Yes" : "No",
    }),
  });

  const result = await response.json();
  if (!response.ok || !result.ok) {
    throw new Error(result.error || "The guest record could not be saved.");
  }

  return result;
}

function firstName() {
  return nameInput.value.trim().split(/\s+/)[0] || "there";
}

startVoice.addEventListener("click", () => {
  speak(messages.welcome, "welcome");
});

ttsAudio.addEventListener("ended", () => {
  card.classList.remove("speaking");
  statusText.textContent = "Waiting for guest information";
});

nameInput.addEventListener("change", () => {
  if (!nameInput.value.trim()) return;
  speak(`Welcome, ${firstName()}. Please enter your email address.`);
});

emailInput.addEventListener("change", () => {
  if (!emailInput.value.trim()) return;
  speak(messages.email, "email");
});

phoneInput.addEventListener("change", () => {
  if (!phoneInput.value.trim()) return;
  speak(messages.phone, "phone");
});

occupationInput.addEventListener("change", () => {
  speak(messages.occupation, "occupation");
});

affiliationInput.addEventListener("change", () => {
  if (!affiliationInput.value.trim()) return;
  speak(messages.affiliation, "affiliation");
});

connectionInput.addEventListener("change", () => {
  speak("Thank you. You can now complete your check-in.", "ready");
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  submitButton.disabled = true;
  submitButton.textContent = "Saving...";
  statusText.textContent = "Saving guest record";

  try {
    await saveGuestRecord();
    const message = `Thank you, ${firstName()}. Welcome to Korean Business Network. Your guest record has been received.`;
    speak(message, "saved");
    submitButton.textContent = "Saved";
    form.reset();
  } catch (error) {
    const message = "Sorry, your guest record could not be saved. Please ask the front desk for assistance.";
    speechText.textContent = message;
    statusText.textContent = "Save failed";
    speak(message, "error");
    submitButton.textContent = "Try again";
    console.error(error);
  } finally {
    window.setTimeout(() => {
      submitButton.disabled = false;
      submitButton.textContent = "Complete check-in";
    }, 1800);
  }
});

if ("speechSynthesis" in window) {
  window.speechSynthesis.onvoiceschanged = chooseEnglishVoice;
}
