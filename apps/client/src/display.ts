function required<T extends HTMLElement>(id: string) {
  const node = document.querySelector<T>(id);
  if (!node) {
    throw new Error(`Missing display control ${id}`);
  }
  return node;
}

export function displayOptions(signal: AbortSignal) {
  const options = { signal };
  const dialog = required<HTMLDialogElement>("#options");
  const guide = required<HTMLDialogElement>("#controls");
  const play = required("#play");
  const showGuide = () => {
    guide.showModal();
    guide.scrollTop = 0;
  };
  required("#show-controls").addEventListener("click", showGuide, options);
  required("#menu-controls").addEventListener("click", showGuide, options);
  window.addEventListener(
    "keydown",
    (event) => {
      if (
        event.key === "?" &&
        !event.repeat &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !play.hidden &&
        !document.querySelector("dialog[open]")
      ) {
        event.preventDefault();
        showGuide();
      }
    },
    options
  );
  const fullscreen = required<HTMLButtonElement>("#fullscreen");
  const message = required("#display-message");
  const install = required<HTMLButtonElement>("#install");
  const help = required("#install-help");
  const standalone = matchMedia("(display-mode: standalone)");
  const immersive = matchMedia("(display-mode: fullscreen)");

  let justInstalled = false;
  let promptInstall: (() => Promise<unknown>) | undefined;

  const refresh = () => {
    const active = Boolean(document.fullscreenElement);
    const installed =
      justInstalled || standalone.matches || (immersive.matches && !active);
    fullscreen.hidden =
      !document.fullscreenEnabled || (immersive.matches && !active);
    fullscreen.textContent = active ? "Exit fullscreen" : "Enter fullscreen";
    help.hidden = installed;
    install.hidden = installed || !promptInstall;
  };
  required("#menu").addEventListener(
    "click",
    () => {
      refresh();
      message.textContent = "";
      dialog.showModal();
    },
    options
  );

  // The HUD and dialogs are siblings of Phaser's canvas container.
  fullscreen.addEventListener(
    "click",
    async () => {
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        } else {
          await document.documentElement.requestFullscreen({
            navigationUI: "hide",
          });
        }
        guide.close();
        dialog.close();
      } catch {
        message.textContent = "Fullscreen is unavailable in this browser.";
      }
    },
    options
  );
  document.addEventListener("fullscreenchange", refresh, options);

  install.addEventListener(
    "click",
    async () => {
      const prompt = promptInstall;
      if (!prompt) {
        return;
      }
      promptInstall = undefined;
      refresh();
      try {
        await prompt();
      } catch {
        message.textContent = "Use your browser menu to install Moonmeadow.";
      }
    },
    options
  );

  window.addEventListener(
    "beforeinstallprompt",
    (event) => {
      if (!("prompt" in event && typeof event.prompt === "function")) {
        return;
      }
      event.preventDefault();
      promptInstall = event.prompt.bind(event);
      refresh();
    },
    options
  );
  window.addEventListener(
    "appinstalled",
    () => {
      justInstalled = true;
      promptInstall = undefined;
      refresh();
    },
    options
  );
  signal.addEventListener(
    "abort",
    () => {
      guide.close();
      dialog.close();
      promptInstall = undefined;
    },
    { once: true }
  );
}

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {
    // The online game remains playable when browser privacy settings block workers.
  });
}
