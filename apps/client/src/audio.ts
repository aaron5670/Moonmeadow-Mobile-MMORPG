import Phaser from "phaser";

const effects = [
  "jump",
  "land",
  "step",
  "swing",
  "hit",
  "hurt",
  "heal",
  "warn",
  "pet",
  "gather",
  "pickup",
  "craft",
  "coin",
  "reward",
  "travel",
  "tap",
  "water",
  "chime",
] as const;
type Effect = (typeof effects)[number];
type Theme = "music-meadow" | "music-hollow";
type Voice = ReturnType<Phaser.Scene["sound"]["add"]>;
// Leave headroom for several effects playing over the score.
const musicGain = 0.65 / 100;
const effectsGain = 0.8 / 100;

function control(id: string, signal: AbortSignal, update: () => void) {
  const input = document.querySelector<HTMLInputElement>(id);
  if (!input) {
    throw new Error("Missing audio control");
  }
  const key = `moonmeadow.audio.${input.id}`;
  try {
    const saved = localStorage.getItem(key);
    if (input.type === "checkbox") {
      input.checked = saved === "true";
    } else if (saved && Number(saved) >= 0 && Number(saved) <= 100) {
      input.value = saved;
    }
  } catch {
    // Storage can be blocked even while the game is playable.
  }
  function show() {
    if (input?.nextElementSibling) {
      const percent = `${input.value}%`;
      input.nextElementSibling.textContent = percent;
      input.setAttribute("aria-valuetext", percent);
    }
  }
  show();
  input.addEventListener(
    "input",
    () => {
      show();
      update();
      try {
        localStorage.setItem(
          key,
          input.type === "checkbox" ? String(input.checked) : input.value
        );
      } catch {
        // Keep the new setting for this session.
      }
    },
    { signal }
  );
  return input;
}

export function audioMixer(scene: Phaser.Scene, signal: AbortSignal) {
  const { sound, load, cache, tweens } = scene;
  const voices = new Map<Effect, Voice>();
  const tracks = new Map<Theme, Voice>();
  const requested = new Set<Theme>();
  const xhr: Phaser.Types.Loader.XHRSettingsObject = {
    responseType: "arraybuffer",
    signal,
    maxRetries: 1,
    timeout: 12_000,
  };
  let activated = false;
  let theme: Theme | undefined;

  const mute = control("#mute", signal, refresh);
  const music = control("#music", signal, refresh);
  const level = control("#effects", signal, refresh);

  function ready() {
    return (
      activated &&
      theme &&
      !signal.aborted &&
      !document.hidden &&
      !mute.checked &&
      !sound.locked &&
      (!("context" in sound) || sound.context.state === "running")
    );
  }

  function play(key: Effect, rate = 1, pan = 0) {
    if (!(ready() && level.valueAsNumber && cache.audio.exists(key))) {
      return;
    }
    let voice = voices.get(key);
    if (!voice) {
      voice = sound.add(key);
      voices.set(key, voice);
    }
    // A new shell note may arrive before the previous chime has faded.
    if (key === "chime" && rate !== 1 && voice.isPlaying) {
      voice.stop();
    }
    // A group of nearby slimes can trigger the same cue in a single patch.
    if (!voice.isPlaying) {
      voice.play({ volume: level.valueAsNumber * effectsGain, rate, pan });
    }
  }

  function fade(track: Voice, volume: number) {
    tweens.killTweensOf(track);
    const adjusting = volume && track.isPlaying;
    if (volume && !track.isPlaying) {
      if (track.isPaused) {
        track.volume = 0;
        track.resume();
      } else {
        track.play("loop", { loop: true, volume: 0 });
      }
    }
    tweens.add({
      targets: track,
      volume,
      duration: adjusting ? 100 : 950,
      onComplete: () => {
        if (!volume) {
          track.pause();
        }
      },
    });
  }

  function score() {
    if (!(theme && ready() && music.valueAsNumber)) {
      return;
    }
    if (!cache.audio.exists(theme)) {
      if (!requested.has(theme)) {
        requested.add(theme);
        load.audio(theme, `/audio/${theme}.mp3`, {}, xhr);
        load.start();
      }
      return;
    }
    if (!tracks.has(theme)) {
      const track = sound.add(theme);
      // scripts/music.mjs wraps each whole-second score with 125 ms of
      // repeated audio on both ends. Exclude these and any MP3 padding.
      track.addMarker({
        name: "loop",
        start: 0.125,
        duration: Math.round(track.totalDuration),
      });
      tracks.set(theme, track);
    }
    for (const [key, track] of tracks) {
      fade(track, key === theme ? music.valueAsNumber * musicGain : 0);
    }
  }

  function refresh() {
    if (signal.aborted) {
      return;
    }
    for (const voice of voices.values()) {
      if (ready() && level.valueAsNumber) {
        voice.volume = level.valueAsNumber * effectsGain;
      } else {
        voice.stop();
      }
    }
    if (!(ready() && music.valueAsNumber)) {
      for (const track of tracks.values()) {
        tweens.killTweensOf(track);
        track.pause();
      }
      return;
    }
    score();
  }

  function activate() {
    if (!activated) {
      activated = true;
      score();
    }
  }
  function loaded(key: string) {
    if (key === theme) {
      score();
    }
  }
  // Start optional downloads outside preload so a missing file cannot delay joining.
  scene.events.once(Phaser.Scenes.Events.CREATE, () => {
    for (const key of effects) {
      load.audio(key, `/audio/${key}.wav`, {}, xhr);
    }
    load.start();
  });
  load.on(Phaser.Loader.Events.FILE_COMPLETE, loaded);
  sound.on(Phaser.Sound.Events.UNLOCKED, score);
  if ("context" in sound) {
    sound.context.addEventListener("statechange", refresh, { signal });
  }
  const gesture = { capture: true, signal, once: true };
  window.addEventListener("pointerdown", activate, gesture);
  window.addEventListener("keydown", activate, gesture);
  document.addEventListener("visibilitychange", refresh, { signal });
  document.addEventListener(
    "toggle",
    (event) => {
      if (event.target instanceof HTMLDialogElement && event.target.open) {
        play("tap");
      }
    },
    { capture: true, signal }
  );
  level.addEventListener("change", () => play("pickup"), { signal });
  signal.addEventListener(
    "abort",
    () => {
      load.off(Phaser.Loader.Events.FILE_COMPLETE, loaded);
      sound.off(Phaser.Sound.Events.UNLOCKED, score);
      for (const track of tracks.values()) {
        tweens.killTweensOf(track);
        track.destroy();
      }
      for (const voice of voices.values()) {
        voice.destroy();
      }
    },
    { once: true }
  );

  return {
    play,
    location(next: Theme | undefined) {
      if (next !== theme) {
        theme = next;
        refresh();
      }
    },
  };
}
