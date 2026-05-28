let currentAudio = null;

// Listen for messages from the background service worker
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.target !== "offscreen") return;

  if (message.action === "play") {
    playAudio(message.url, sendResponse);
    return true; // Keep channel open for async response
  }

  if (message.action === "stop") {
    stopAudio(sendResponse);
    return true;
  }
});

function playAudio(url, sendResponse) {

  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio.src = "";
    currentAudio = null;
  }

  try {

    if (url.startsWith("//")) {
      url = "https:" + url;
    }

    currentAudio = new Audio(url);

    currentAudio.onended = () => {
      currentAudio = null;
    };

    currentAudio.onerror = (e) => {
      console.error("Audio error:", e);
    };

    currentAudio.play()
      .then(() => {
        sendResponse({ success: true });
      })
      .catch((err) => {
        console.error("Audio play failed:", err);

        sendResponse({
          success: false,
          error: err.message
        });
      });

  } catch (err) {

    console.error("Audio creation failed:", err);

    sendResponse({
      success: false,
      error: err.message
    });
  }
}
function stopAudio(sendResponse) {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  sendResponse({ success: true });
}
