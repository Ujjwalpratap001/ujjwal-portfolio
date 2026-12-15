// ==UserScript==
// @name         Monkeytype → Ujjwal Portfolio Live Stats
// @namespace    https://ujjwalpratap001.github.io/ujjwal-portfolio/
// @version      1.0.0
// @description  Sends aggregate typing counts after a Monkeytype test; never reads or uploads typed text.
// @match        https://monkeytype.com/*
// @match        https://www.monkeytype.com/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(() => {
  "use strict";

  // Fill these in locally after deploying the Cloudflare Worker.
  // Do not commit your personal token or a configured copy of this script.
  const WORKER_URL = "https://YOUR-WORKER.workers.dev";
  const INGEST_TOKEN = "PASTE_YOUR_INGEST_TOKEN_HERE";

  if (WORKER_URL.includes("YOUR-WORKER") || INGEST_TOKEN.includes("PASTE_")) {
    console.info("[Monkeytype Live Stats] Add your Worker URL and ingest token to enable sync.");
    return;
  }

  const metrics = {
    words: 0,
    letters: 0,
    keyPresses: 0,
    currentWordCharacters: 0,
    completedWordLengths: [],
  };

  let sentForThisTest = false;
  let resultWasVisible = false;
  let pendingPayload = null;
  let uploadAttempts = 0;

  function resetTest() {
    metrics.words = 0;
    metrics.letters = 0;
    metrics.keyPresses = 0;
    metrics.currentWordCharacters = 0;
    metrics.completedWordLengths = [];
    sentForThisTest = false;
    pendingPayload = null;
    uploadAttempts = 0;
  }

  function isResultVisible() {
    const result = document.querySelector("#result");
    if (!result || result.hidden || result.getAttribute("aria-hidden") === "true") return false;
    if (result.classList.contains("hidden")) return false;
    const style = window.getComputedStyle(result);
    return style.display !== "none" && style.visibility !== "hidden" && result.getClientRects().length > 0;
  }

  function onTypingKeydown(event) {
    if (!event.isTrusted) return;
    if (!event.target || event.target.id !== "wordsInput") return;
    // Shift is allowed because Shift+A is still one typed letter.
    if (event.ctrlKey || event.altKey || event.metaKey) return;

    if (sentForThisTest) resetTest();

    const key = event.key;
    if (key === "Backspace") {
      metrics.keyPresses += 1;
      if (metrics.currentWordCharacters > 0) {
        metrics.currentWordCharacters -= 1;
      } else if (metrics.completedWordLengths.length > 0) {
        metrics.currentWordCharacters = metrics.completedWordLengths.pop();
        metrics.words = Math.max(0, metrics.words - 1);
      }
      return;
    }

    if (key === " " || key === "Spacebar") {
      metrics.keyPresses += 1;
      if (metrics.currentWordCharacters > 0) {
        metrics.words += 1;
        metrics.completedWordLengths.push(metrics.currentWordCharacters);
        metrics.currentWordCharacters = 0;
      }
      return;
    }

    // A one-character key is a printable character (letters, numbers or punctuation).
    // Modifier-only keys, navigation keys and shortcuts are not counted.
    if (typeof key === "string" && Array.from(key).length === 1) {
      metrics.keyPresses += 1;
      metrics.currentWordCharacters += 1;
      if (/^[a-z]$/i.test(key)) metrics.letters += 1;
    }
  }

  async function upload() {
    if (!pendingPayload || uploadAttempts >= 3) return;
    uploadAttempts += 1;
    try {
      const response = await fetch(WORKER_URL.replace(/\/+$/, "") + "/api/monkeytype/ingest", {
        method: "POST",
        mode: "cors",
        credentials: "omit",
        keepalive: true,
        headers: {
          "Content-Type": "application/json",
          "X-Typing-Token": INGEST_TOKEN,
        },
        body: JSON.stringify(pendingPayload),
      });
      if (!response.ok) {
        const detail = await response.json().catch(() => ({}));
        throw new Error(detail.error || "Worker returned HTTP " + response.status);
      }
      console.info("[Monkeytype Live Stats] Test metrics synced.");
    } catch (error) {
      console.warn("[Monkeytype Live Stats] Sync attempt " + uploadAttempts + " failed.", error);
      if (uploadAttempts < 3) window.setTimeout(upload, 2000 * uploadAttempts);
    }
  }

  function finishTest() {
    if (sentForThisTest || metrics.keyPresses === 0) return;
    sentForThisTest = true;
    const words = metrics.words + (metrics.currentWordCharacters > 0 ? 1 : 0);
    pendingPayload = {
      testId: (crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now().toString(16) + "-" + Math.random().toString(36).slice(2)),
      timestamp: Date.now(),
      words,
      letters: metrics.letters,
      keyPresses: metrics.keyPresses,
    };
    upload();
  }

  function inspectResult() {
    const visible = isResultVisible();
    if (visible && !resultWasVisible) finishTest();
    if (!visible && resultWasVisible) resetTest();
    resultWasVisible = visible;
  }

  document.addEventListener("keydown", onTypingKeydown, true);

  const observer = new MutationObserver(inspectResult);
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["class", "style", "hidden", "aria-hidden"],
  });

  // Some Monkeytype UI transitions happen outside the observed result node.
  window.setInterval(inspectResult, 1000);
})();
