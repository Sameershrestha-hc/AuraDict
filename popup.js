document.addEventListener("DOMContentLoaded", () => {
  const searchForm = document.getElementById("search-form");
  const searchInput = document.getElementById("search-input");
  const defaultView = document.getElementById("default-view");
  const resultView = document.getElementById("result-view");
  const loadingView = document.getElementById("loading-view");
  const errorView = document.getElementById("error-view");
  const errorMessage = document.getElementById("error-message");

  const resultWord = document.getElementById("result-word");
  const resultPhonetic = document.getElementById("result-phonetic");
  const voiceBtn = document.getElementById("voice-btn");
  const resultMeanings = document.getElementById("result-meanings");

  const historySection = document.getElementById("history-section");
  const historyList = document.getElementById("history-list");
  const clearHistoryBtn = document.getElementById("clear-history-btn");

  let audioUrl = null;
  let audioObj = null;

  // Initialize: Load history
  loadHistory();

  // Search Submit
  searchForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const word = searchInput.value.trim();
    if (word) {
      await performLookup(word);
    }
  });

  // Clear History
  clearHistoryBtn.addEventListener("click", async () => {
    await chrome.storage.local.remove("searchHistory");
    loadHistory();
  });

  // Switch between view sections
  function showView(view) {
    defaultView.style.display = view === "default" ? "flex" : "none";
    resultView.style.display = view === "result" ? "flex" : "none";
    loadingView.style.display = view === "loading" ? "flex" : "none";
    errorView.style.display = view === "error" ? "flex" : "none";

    // Stop audio when changing views
    if (audioObj) {
      audioObj.pause();
      audioObj = null;
    }
  }

  // Load and display recent searches
  async function loadHistory() {
    try {
      const { searchHistory = [] } = await chrome.storage.local.get("searchHistory");
      if (searchHistory.length > 0) {
        historySection.style.display = "block";
        historyList.innerHTML = "";
        
        searchHistory.forEach((word) => {
          const item = document.createElement("button");
          item.className = "history-item";
          item.textContent = word;
          item.type = "button";
          
          item.addEventListener("click", () => {
            searchInput.value = word;
            performLookup(word);
          });
          
          historyList.appendChild(item);
        });
      } else {
        historySection.style.display = "none";
      }
    } catch (e) {
      console.error("Error loading search history:", e);
    }
  }

  // Save successful search to history
  async function saveToHistory(word) {
    try {
      const { searchHistory = [] } = await chrome.storage.local.get("searchHistory");
      // Prevent duplicates and put new word at start
      const filtered = searchHistory.filter(w => w.toLowerCase() !== word.toLowerCase());
      const updated = [word, ...filtered].slice(0, 20); // Save last 20 words
      await chrome.storage.local.set({ searchHistory: updated });
      await loadHistory();
    } catch (e) {
      console.error("Error saving word to history:", e);
    }
  }

  // Query Background script for definitions
  async function performLookup(word) {
    showView("loading");
    
    try {
      chrome.runtime.sendMessage({ action: "lookup", word: word }, async (response) => {
        if (chrome.runtime.lastError) {
          showError("Error communicating with background worker.");
          return;
        }

        if (response && response.success) {
          const data = response.data[0];
          renderResult(data);
          await saveToHistory(data.word);
          showView("result");
        } else {
          showError(response ? response.error : "Word not found.");
        }
      });
    } catch (e) {
      console.error("Lookup error:", e);
      showError("Unexpected error occurred.");
    }
  }

  // Display error message
  function showError(msg) {
    errorMessage.textContent = msg;
    showView("error");
  }

  // Render search results
  function renderResult(data) {
    resultWord.textContent = data.word;
    
    // Phonetics
    const phoneticText = data.phonetic || (data.phonetics && data.phonetics.find(p => p.text)?.text) || "";
    resultPhonetic.textContent = phoneticText;

    // Audio Url
    audioUrl = null;
    if (data.phonetics && data.phonetics.length > 0) {
      const audioPhonetic = data.phonetics.find(p => p.audio && p.audio.trim() !== "");
      if (audioPhonetic) {
        audioUrl = audioPhonetic.audio;
      }
    }

    if (audioUrl) {
      voiceBtn.style.display = "inline-flex";
    } else {
      voiceBtn.style.display = "none";
    }

    // Meanings List
    resultMeanings.innerHTML = "";
    if (data.meanings && data.meanings.length > 0) {
      data.meanings.forEach((meaning) => {
        const partOfSpeech = meaning.partOfSpeech;
        const definitions = meaning.definitions || [];

        if (definitions.length === 0) return;

        const meaningSec = document.createElement("div");
        meaningSec.className = "meaning-section";

        const posHeader = document.createElement("div");
        posHeader.className = "pos-header";
        posHeader.textContent = partOfSpeech;
        meaningSec.appendChild(posHeader);

        const defOl = document.createElement("ol");
        defOl.className = "definition-list";

        definitions.slice(0, 3).forEach((def) => {
          const li = document.createElement("li");
          li.className = "definition-item";
          
          let html = `<div class="definition-text">${escapeHtml(def.definition)}</div>`;
          if (def.example) {
            html += `<div class="example">"${escapeHtml(def.example)}"</div>`;
          }
          li.innerHTML = html;
          defOl.appendChild(li);
        });

        meaningSec.appendChild(defOl);

        // Synonyms
        if (meaning.synonyms && meaning.synonyms.length > 0) {
          const synDiv = document.createElement("div");
          synDiv.className = "related-words";
          synDiv.innerHTML = `<span class="related-title">Synonyms:</span> ` + 
            meaning.synonyms.slice(0, 4).map(s => `<span class="related-pill">${escapeHtml(s)}</span>`).join(" ");
          meaningSec.appendChild(synDiv);
        }

        resultMeanings.appendChild(meaningSec);
      });
    } else {
      resultMeanings.innerHTML = `<div class="error-box">No definitions available.</div>`;
    }
  }

  // Play audio pronunciation
  voiceBtn.addEventListener("click", () => {
    if (!audioUrl) return;

    if (audioObj) {
      audioObj.pause();
      audioObj = null;
    }

    chrome.runtime.sendMessage({ action: "getAudio", url: audioUrl }, (response) => {
      if (chrome.runtime.lastError) {
        console.error("Error requesting audio from background worker:", chrome.runtime.lastError);
        return;
      }

      if (response && response.success) {
        try {
          audioObj = new Audio(response.dataUrl);
          audioObj.play().catch((err) => {
            console.error("Voice playback blocked:", err);
          });
        } catch (err) {
          console.error("Error playing audio:", err);
        }
      } else {
        console.error("Failed to load audio:", response ? response.error : "Unknown error");
      }
    });
  });

  // Escaping Utility
  function escapeHtml(str) {
    if (!str) return "";
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }
});
