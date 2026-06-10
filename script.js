"use strict";

/* ---------- Character sets ---------- */
const CHARSETS = {
  uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  lowercase: "abcdefghijklmnopqrstuvwxyz",
  digits: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.<>?",
};

const PRESETS = {
  simple: { uppercase: false, lowercase: true, digits: true, symbols: false, length: 12 },
  medium: { uppercase: true, lowercase: true, digits: true, symbols: false, length: 16 },
  strong: { uppercase: true, lowercase: true, digits: true, symbols: true, length: 20 },
};

const STRENGTH_LABELS = ["Weak", "Weak", "Fair", "Good", "Strong"];

/* ---------- Elements ---------- */
const els = {
  display: document.getElementById("password-display"),
  copyBtn: document.getElementById("copy-btn"),
  copiedNote: document.getElementById("copied-note"),
  strength: document.getElementById("strength"),
  strengthLabel: document.getElementById("strength-label"),
  segments: document.querySelectorAll(".strength .segment"),
  presetBtns: document.querySelectorAll(".segment-btn"),
  length: document.getElementById("length"),
  lengthValue: document.getElementById("length-value"),
  toggles: {
    uppercase: document.getElementById("opt-uppercase"),
    lowercase: document.getElementById("opt-lowercase"),
    digits: document.getElementById("opt-digits"),
    symbols: document.getElementById("opt-symbols"),
  },
  charsetError: document.getElementById("charset-error"),
  countMinus: document.getElementById("count-minus"),
  countPlus: document.getElementById("count-plus"),
  countValue: document.getElementById("count-value"),
  generateBtn: document.getElementById("generate-btn"),
  listWrap: document.getElementById("password-list-wrap"),
  list: document.getElementById("password-list"),
  copyAllBtn: document.getElementById("copy-all-btn"),
};

const COUNT_MIN = 1;
const COUNT_MAX = 10;
let count = 1;
let passwords = [];
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Secure random helpers ---------- */
function randomInt(maxExclusive) {
  // Rejection sampling to avoid modulo bias
  const limit = Math.floor(0xffffffff / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  let x;
  do {
    crypto.getRandomValues(buf);
    x = buf[0];
  } while (x >= limit);
  return x % maxExclusive;
}

function randomChar(charset) {
  return charset[randomInt(charset.length)];
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/* ---------- Generation ---------- */
function getEnabledTypes() {
  return Object.keys(CHARSETS).filter((type) => els.toggles[type].checked);
}

function generatePassword(length, enabledTypes) {
  const charset = enabledTypes.map((t) => CHARSETS[t]).join("");
  const chars = [];

  // Guarantee at least one char from each enabled type
  if (length >= enabledTypes.length) {
    for (const type of enabledTypes) {
      chars.push(randomChar(CHARSETS[type]));
    }
  }

  while (chars.length < length) {
    chars.push(randomChar(charset));
  }

  return shuffle(chars).join("");
}

/* ---------- Strength ---------- */
/* Estimate strength of any password (generated or typed by the user)
   based on its length and the character classes it actually contains */
function estimateStrength(password) {
  let charsetSize = 0;
  if (/[A-Z]/.test(password)) charsetSize += CHARSETS.uppercase.length;
  if (/[a-z]/.test(password)) charsetSize += CHARSETS.lowercase.length;
  if (/[0-9]/.test(password)) charsetSize += CHARSETS.digits.length;
  if (/[^A-Za-z0-9]/.test(password)) charsetSize += CHARSETS.symbols.length;

  const entropy = password.length * Math.log2(charsetSize || 1);

  if (entropy < 40) return 1;
  if (entropy < 60) return 2;
  if (entropy < 90) return 3;
  return 4;
}

function renderStrength(score) {
  els.strength.hidden = false;
  els.segments.forEach((seg, i) => {
    seg.classList.toggle("is-filled", i < score);
  });
  els.strengthLabel.textContent = STRENGTH_LABELS[score];
}

/* ---------- Rendering ---------- */
function charSpan(ch) {
  const span = document.createElement("span");
  if (/[0-9]/.test(ch)) span.className = "ch-digit";
  else if (/[^a-zA-Z0-9]/.test(ch)) span.className = "ch-symbol";
  span.textContent = ch;
  return span;
}

function renderPasswordText(container, password) {
  container.textContent = "";
  for (const ch of password) {
    container.appendChild(charSpan(ch));
  }
}

/* Scramble-settle animation: characters flicker briefly, then settle left to right */
function animatePassword(container, password) {
  if (prefersReducedMotion) {
    renderPasswordText(container, password);
    return;
  }

  const allChars = Object.values(CHARSETS).join("");
  const spans = [];
  container.textContent = "";
  for (const ch of password) {
    const span = charSpan(ch);
    span.textContent = randomChar(allChars);
    container.appendChild(span);
    spans.push(span);
  }

  const duration = 300;
  const start = performance.now();

  function tick(now) {
    const progress = Math.min((now - start) / duration, 1);
    const settled = Math.floor(progress * password.length);

    spans.forEach((span, i) => {
      span.textContent = i < settled ? password[i] : randomChar(allChars);
    });

    if (progress < 1) {
      requestAnimationFrame(tick);
    } else {
      renderPasswordText(container, password);
    }
  }

  requestAnimationFrame(tick);
}

function renderList() {
  if (passwords.length <= 1) {
    els.listWrap.hidden = true;
    els.list.textContent = "";
    return;
  }

  els.listWrap.hidden = false;
  els.list.textContent = "";

  passwords.forEach((pw) => {
    const li = document.createElement("li");

    const span = document.createElement("span");
    span.className = "pw";
    renderPasswordText(span, pw);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "icon-btn";
    btn.setAttribute("aria-label", "Copy password");
    btn.innerHTML =
      '<svg class="icon icon-copy" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10.5 5.5V4A1.5 1.5 0 0 0 9 2.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>' +
      '<svg class="icon icon-check" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    btn.addEventListener("click", () => copyToClipboard(pw, btn));

    li.append(span, btn);
    els.list.appendChild(li);
  });
}

/* ---------- Clipboard ---------- */
async function copyToClipboard(text, iconBtn) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Fallback for environments where the Clipboard API is unavailable (e.g. file://)
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }

  if (iconBtn) {
    iconBtn.classList.add("is-copied");
    setTimeout(() => iconBtn.classList.remove("is-copied"), 1500);
  }

  els.copiedNote.textContent = "Copied";
  clearTimeout(copyToClipboard._timer);
  copyToClipboard._timer = setTimeout(() => {
    els.copiedNote.textContent = "";
  }, 1500);
}

/* ---------- Controls ---------- */
function setPresetActive(name) {
  els.presetBtns.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.preset === name);
  });
}

function applyPreset(name) {
  const preset = PRESETS[name];
  for (const type of Object.keys(els.toggles)) {
    els.toggles[type].checked = preset[type];
  }
  els.length.value = preset.length;
  updateLengthUI();
  setPresetActive(name);
  validateCharset();
}

/* Deselect preset highlight when toggles no longer match any preset */
function syncPresetHighlight() {
  const current = Object.keys(els.toggles).map((t) => els.toggles[t].checked);
  for (const [name, preset] of Object.entries(PRESETS)) {
    const matches = Object.keys(els.toggles).every((t) => els.toggles[t].checked === preset[t]);
    if (matches) {
      setPresetActive(name);
      return;
    }
  }
  setPresetActive(null);
}

function updateLengthUI() {
  const { value, min, max } = els.length;
  els.lengthValue.textContent = value;
  const fill = ((value - min) / (max - min)) * 100;
  els.length.style.setProperty("--fill", fill + "%");
}

function updateCountUI() {
  els.countValue.textContent = count;
  els.countMinus.disabled = count <= COUNT_MIN;
  els.countPlus.disabled = count >= COUNT_MAX;
}

function validateCharset() {
  const valid = getEnabledTypes().length > 0;
  els.charsetError.hidden = valid;
  els.generateBtn.disabled = !valid;
  return valid;
}

/* ---------- Generate ---------- */
function generate() {
  if (!validateCharset()) return;

  const enabledTypes = getEnabledTypes();
  const length = Number(els.length.value);

  passwords = Array.from({ length: count }, () => generatePassword(length, enabledTypes));

  animatePassword(els.display, passwords[0]);
  els.copyBtn.hidden = false;
  renderStrength(estimateStrength(passwords[0]));
  renderList();
}

/* ---------- Manual input (type your own password to check it) ---------- */
function handleManualInput() {
  const text = els.display.textContent.replace(/[\r\n]/g, "");
  passwords = text ? [text] : [];

  els.copyBtn.hidden = !text;
  renderList();

  if (text) {
    renderStrength(estimateStrength(text));
  } else {
    els.strength.hidden = true;
  }
}

/* ---------- Event wiring ---------- */
els.presetBtns.forEach((btn) => {
  btn.addEventListener("click", () => applyPreset(btn.dataset.preset));
});

els.length.addEventListener("input", updateLengthUI);

for (const toggle of Object.values(els.toggles)) {
  toggle.addEventListener("change", () => {
    validateCharset();
    syncPresetHighlight();
  });
}

els.countMinus.addEventListener("click", () => {
  count = Math.max(COUNT_MIN, count - 1);
  updateCountUI();
});

els.countPlus.addEventListener("click", () => {
  count = Math.min(COUNT_MAX, count + 1);
  updateCountUI();
});

els.generateBtn.addEventListener("click", generate);

els.copyBtn.addEventListener("click", () => {
  if (passwords[0]) copyToClipboard(passwords[0], els.copyBtn);
});

els.copyAllBtn.addEventListener("click", () => {
  if (passwords.length) copyToClipboard(passwords.join("\n"));
});

els.display.addEventListener("input", handleManualInput);

els.display.addEventListener("keydown", (e) => {
  // Single-line field: Enter confirms instead of inserting a newline
  if (e.key === "Enter") {
    e.preventDefault();
    els.display.blur();
  }
});

els.display.addEventListener("blur", () => {
  // Re-apply digit/symbol toning after manual editing
  if (passwords[0]) renderPasswordText(els.display, passwords[0]);
});

els.display.addEventListener("paste", (e) => {
  // Paste as plain text, stripped of line breaks
  e.preventDefault();
  const text = e.clipboardData.getData("text/plain").replace(/[\r\n]/g, "");
  document.execCommand("insertText", false, text);
});

document.addEventListener("keydown", (e) => {
  const active = document.activeElement;
  if (e.key === "Enter" && !["BUTTON", "A"].includes(active.tagName) && active !== els.display) {
    generate();
  }
});

/* ---------- Init ---------- */
updateLengthUI();
updateCountUI();
generate();
