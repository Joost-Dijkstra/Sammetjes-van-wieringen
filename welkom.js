(() => {
  const button = document.querySelector("#install");
  const status = document.querySelector("#install-status");
  const android = document.querySelector("#android");
  const apple = document.querySelector("#apple");
  const displayMode = window.matchMedia("(display-mode: standalone)");
  const isApple = /iPhone|iPod|iPad/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let pending = null;

  function updateDisplayMode() {
    if (displayMode.matches || navigator.standalone === true) {
      location.replace("./index.html");
    }
  }
  updateDisplayMode();
  displayMode.addEventListener("change", updateDisplayMode);
  apple.open = isApple;
  android.open = /Android/i.test(navigator.userAgent);

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    pending = event;
    button.hidden = false;
    status.textContent = "";
  });

  button.addEventListener("click", async () => {
    if (!pending) return;
    const prompt = pending;
    pending = null;
    button.hidden = true;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === "accepted") return;
      status.textContent = "Liever later? Je kunt hieronder het spel openen.";
    } catch {
      status.textContent = "Volg de stappen voor jouw telefoon hieronder.";
    }
    android.open = /Android/i.test(navigator.userAgent);
  });

  window.addEventListener("appinstalled", () => {
    pending = null;
    button.hidden = true;
    apple.open = android.open = false;
    status.textContent = "Geïnstalleerd! Open Sammeltjes via het nieuwe icoon.";
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {
      // The browser game and manual installation instructions remain accessible.
    });
  }
})();
