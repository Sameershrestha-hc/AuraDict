(function () {

  // Prevent double injection
  if (window.AuraDictLoaded) return;
  window.AuraDictLoaded = true;

  let currentWord = "";
  let audioUrl = null;

  // Create Shadow Host
  const host = document.createElement("div");
  host.id = "auradict-shadow-host";
  document.body.appendChild(host);

  // Attach Shadow Root
  const shadowRoot = host.attachShadow({ mode: "open" });

  // Load CSS into Shadow DOM
  const cssLink = document.createElement("link");
  cssLink.rel = "stylesheet";
  cssLink.href = chrome.runtime.getURL("content.css");
  shadowRoot.appendChild(cssLink);

  // Create Container
  const container = document.createElement("div");
  container.id = "auradict-container";
  shadowRoot.appendChild(container);

  // Render UI
  container.innerHTML = `
    <button id="auradict-trigger" title="Look up definition" style="display: none;">
      <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
      </svg>
    </button>

    <div id="auradict-card" style="display: none;">
      <div class="auradict-card-header">

        <div class="auradict-word-info">
          <h3 id="auradict-word"></h3>
          <span id="auradict-phonetic"></span>
        </div>

        <div class="auradict-header-actions">

          <button id="auradict-voice-btn"
                  class="auradict-action-btn"
                  title="Play pronunciation"
                  style="display: none;">

            <svg viewBox="0 0 24 24"
                 width="16"
                 height="16"
                 stroke="currentColor"
                 stroke-width="2"
                 fill="none"
                 stroke-linecap="round"
                 stroke-linejoin="round">

              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>

            </svg>
          </button>

          <button id="auradict-close-btn"
                  class="auradict-action-btn"
                  title="Close">

            <svg viewBox="0 0 24 24"
                 width="16"
                 height="16"
                 stroke="currentColor"
                 stroke-width="2"
                 fill="none"
                 stroke-linecap="round"
                 stroke-linejoin="round">

              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>

            </svg>
          </button>

        </div>
      </div>

      <div class="auradict-card-body" id="auradict-body">
        <div id="auradict-meanings"></div>
      </div>
    </div>
  `;

  const trigger = shadowRoot.getElementById("auradict-trigger");
  const card = shadowRoot.getElementById("auradict-card");
  const wordEl = shadowRoot.getElementById("auradict-word");
  const phoneticEl = shadowRoot.getElementById("auradict-phonetic");
  const voiceBtn = shadowRoot.getElementById("auradict-voice-btn");
  const closeBtn = shadowRoot.getElementById("auradict-close-btn");
  const meaningsEl = shadowRoot.getElementById("auradict-meanings");

  // Prevent clicks inside extension UI
  container.addEventListener("mouseup", (e) => e.stopPropagation());
  container.addEventListener("mousedown", (e) => e.stopPropagation());

  // Listen for selection
  document.addEventListener("mouseup", (e) => {

    if (e.target === host) return;

    setTimeout(() => {
      handleSelection();
    }, 10);
  });

  // Escape key closes UI
  document.addEventListener("keydown", (e) => {

    if (e.key === "Escape") {
      hideAll();
    }
  });

  // Handle selection
  function handleSelection() {

    const selection = window.getSelection();

    if (!selection) return;

    const text = selection.toString().trim();

    const cleanWord = text.replace(
      /^[^\w\u00C0-\u00FF]+|[^\w\u00C0-\u00FF]+$/g,
      ""
    );

    const isValid =
      cleanWord.length >= 2 &&
      cleanWord.length <= 45 &&
      !/\d/.test(cleanWord) &&
      cleanWord.split(/\s+/).length <= 4;

    if (!isValid) {

      if (card.style.display === "none") {
        hideTrigger();
      }

      return;
    }

    currentWord = cleanWord;

    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();

    positionTrigger(rect);
  }

  // Position trigger
  function positionTrigger(rect) {

    trigger.style.display = "flex";
    card.style.display = "none";

    const triggerWidth = 28;
    const triggerHeight = 28;

    const scrollX = window.scrollX || window.pageXOffset;
    const scrollY = window.scrollY || window.pageYOffset;

    let left =
      rect.left +
      scrollX +
      (rect.width - triggerWidth) / 2;

    let top =
      rect.top +
      scrollY -
      triggerHeight -
      8;

    if (top < scrollY + 5) {
      top = rect.bottom + scrollY + 8;
    }

    if (left < scrollX + 5) {
      left = scrollX + 5;
    }

    if (
      left + triggerWidth >
      scrollX + window.innerWidth - 5
    ) {
      left =
        scrollX +
        window.innerWidth -
        triggerWidth -
        5;
    }

    trigger.style.left = `${left}px`;
    trigger.style.top = `${top}px`;

    trigger.classList.add("auradict-visible");
  }

  // Trigger click
  trigger.addEventListener("click", async () => {

    trigger.style.display = "none";
    trigger.classList.remove("auradict-visible");

    const selection = window.getSelection();

    if (!selection || selection.rangeCount === 0) return;

    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();

    showCardLoading(rect);

    await lookupWord(currentWord);
  });

  // Loading state
  function showCardLoading(rect) {

    card.style.display = "flex";
    card.classList.add("auradict-visible");

    wordEl.textContent = currentWord;

    phoneticEl.textContent = "Loading...";

    voiceBtn.style.display = "none";

    meaningsEl.innerHTML =
      `<div class="auradict-loader"></div>`;

    positionCard(rect);
  }

  // Position card
  function positionCard(rect) {

    const cardWidth = 320;
    const cardHeight = 240;

    const scrollX = window.scrollX || window.pageXOffset;
    const scrollY = window.scrollY || window.pageYOffset;

    let left =
      rect.left +
      scrollX +
      (rect.width - cardWidth) / 2;

    let top =
      rect.bottom +
      scrollY +
      8;

    if (
      rect.bottom + cardHeight >
      window.innerHeight
    ) {
      top =
        rect.top +
        scrollY -
        cardHeight -
        8;
    }

    if (top < scrollY + 5) {
      top = scrollY + 5;
    }

    if (left < scrollX + 5) {
      left = scrollX + 5;
    }

    const maxLeft =
      scrollX +
      window.innerWidth -
      cardWidth -
      10;

    if (left > maxLeft) {
      left = maxLeft;
    }

    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
  }

  // Lookup word
  async function lookupWord(word) {

    try {

      chrome.runtime.sendMessage(
        {
          action: "lookup",
          word: word
        },
        (response) => {

          if (chrome.runtime.lastError) {

            showError(
              "Error communicating with extension background worker."
            );

            return;
          }

          if (response && response.success) {

            renderData(response.data[0]);

            saveToHistory(word);

          } else {

            showError(
              response
                ? response.error
                : "Word not found."
            );
          }
        }
      );

    } catch (e) {

      console.error(e);

      showError(
        "Unexpected error occurred while fetching definition."
      );
    }
  }

  // Save history
  async function saveToHistory(word) {

    try {

      const { searchHistory = [] } =
        await chrome.storage.local.get(
          "searchHistory"
        );

      const filtered =
        searchHistory.filter(
          w => w.toLowerCase() !== word.toLowerCase()
        );

      const updated =
        [word, ...filtered].slice(0, 30);

      await chrome.storage.local.set({
        searchHistory: updated
      });

    } catch (err) {

      console.error(
        "Failed to save search history:",
        err
      );
    }
  }

  // Show error
  function showError(msg) {

    phoneticEl.textContent = "Error";

    voiceBtn.style.display = "none";

    meaningsEl.innerHTML =
      `<div class="auradict-error">${msg}</div>`;
  }

  // Render dictionary data
  function renderData(data) {

    wordEl.textContent = data.word;

    const phoneticText =
      data.phonetic ||
      (
        data.phonetics &&
        data.phonetics.find(p => p.text)?.text
      ) ||
      "";

    phoneticEl.textContent = phoneticText;

    // Audio
    audioUrl = null;

    if (data.phonetics?.length > 0) {

      const audioPhonetic =
        data.phonetics.find(
          p => p.audio && p.audio.trim() !== ""
        );

      if (audioPhonetic) {
        audioUrl = audioPhonetic.audio;
      }
    }

    voiceBtn.style.display =
      audioUrl
        ? "inline-flex"
        : "none";

    // Meanings
    meaningsEl.innerHTML = "";

    if (data.meanings?.length > 0) {

      data.meanings.forEach((meaning) => {

        const definitions =
          meaning.definitions || [];

        if (definitions.length === 0) return;

        const meaningSec =
          document.createElement("div");

        meaningSec.className =
          "auradict-meaning-section";

        const posHeader =
          document.createElement("div");

        posHeader.className =
          "auradict-pos-header";

        posHeader.textContent =
          meaning.partOfSpeech;

        meaningSec.appendChild(posHeader);

        const defOl =
          document.createElement("ol");

        defOl.className =
          "auradict-definition-list";

        definitions
          .slice(0, 3)
          .forEach((def) => {

            const li =
              document.createElement("li");

            li.className =
              "auradict-definition-item";

            let html =
              `<div class="auradict-definition-text">${escapeHtml(def.definition)}</div>`;

            if (def.example) {

              html +=
                `<div class="auradict-example">"${escapeHtml(def.example)}"</div>`;
            }

            li.innerHTML = html;

            defOl.appendChild(li);
          });

        meaningSec.appendChild(defOl);

        meaningsEl.appendChild(meaningSec);
      });

    } else {

      meaningsEl.innerHTML =
        `<div class="auradict-error">No definitions available.</div>`;
    }
  }

  // Play pronunciation
  voiceBtn.addEventListener("click", () => {

    if (!audioUrl) return;

    chrome.runtime.sendMessage(
      {
        action: "playAudio",
        url: audioUrl
      },
      (response) => {

        if (chrome.runtime.lastError) {

          console.error(
            "Runtime error:",
            chrome.runtime.lastError
          );

          return;
        }

        if (!response?.success) {

          console.error(
            "Audio playback failed:",
            response?.error
          );
        }
      }
    );
  });

  // Close button
  closeBtn.addEventListener("click", () => {
    hideAll();
  });

  // Outside click
  document.addEventListener("mousedown", (e) => {

    if (!host.contains(e.target)) {
      hideAll();
    }
  });

  function hideTrigger() {

    trigger.style.display = "none";

    trigger.classList.remove(
      "auradict-visible"
    );
  }

  function hideAll() {

    hideTrigger();

    card.style.display = "none";

    card.classList.remove(
      "auradict-visible"
    );
  }

  // Escape HTML
  function escapeHtml(str) {

    if (!str) return "";

    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

})();