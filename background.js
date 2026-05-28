let creatingOffscreenDocument;

async function setupOffscreenDocument() {
  const offscreenUrl = chrome.runtime.getURL("offscreen.html");

  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"],
    documentUrls: [offscreenUrl]
  });

  if (existingContexts.length > 0) {
    return;
  }

  if (creatingOffscreenDocument) {
    await creatingOffscreenDocument;
  } else {
    creatingOffscreenDocument = chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["AUDIO_PLAYBACK"],
      justification: "Play pronunciation audio"
    });

    await creatingOffscreenDocument;
    creatingOffscreenDocument = null;
  }
}
// Listen for messages from content scripts or the popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "lookup") {
    // Run an async self-invoking function because the listener itself cannot be async
    (async () => {
      try {
        const word = request.word.trim();
        if (!word) {
          sendResponse({ success: false, error: "Empty word" });
          return;
        }

        const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`;
        const response = await fetch(url);
        
        if (response.status === 404) {
          sendResponse({ success: false, error: "Word not found in the dictionary." });
          return;
        }
        
        if (!response.ok) {
          sendResponse({ success: false, error: `API error (status ${response.status})` });
          return;
        }

        const data = await response.json();
        sendResponse({ success: true, data: data });
      } catch (error) {
        console.error("Fetch error in background worker:", error);
        sendResponse({ success: false, error: "Failed to connect to the dictionary service. Please check your internet connection." });
      }
    })();
    
    return true; // Crucial: Keeps the message channel open for the asynchronous sendResponse
  }

  if (request.action === "playAudio") {
  (async () => {
    try {
      await setupOffscreenDocument();

      chrome.runtime.sendMessage({
        target: "offscreen",
        action: "play",
        url: request.url
      }, sendResponse);

    } catch (err) {
      console.error(err);
      sendResponse({
        success: false,
        error: err.message
      });
    }
  })();

  return true;
}
});
