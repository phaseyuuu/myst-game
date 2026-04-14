const scenes = Array.from(document.querySelectorAll(".scene"));
const gameShell = document.querySelector(".game-shell");
const validSceneIds = new Set(scenes.map((scene) => scene.id));
const initialSceneId = scenes.find((scene) => scene.classList.contains("is-active"))?.id || "scene-intro";
const sceneHistory = [initialSceneId];

const SCENE_SWITCH_DELAY_MS = 110;
const SCENE_FADE_OUT_MS = 95;
const SCENE_FADE_IN_MS = 160;

const bgmAudio = new Audio("./assets/audio/drip-loop.mp3");
bgmAudio.preload = "auto";
bgmAudio.loop = false;
bgmAudio.volume = 0;

const doorAudio = new Audio("./assets/audio/door-open.mp3");
doorAudio.preload = "auto";
doorAudio.volume = 0;

audioInit();

let audioUnlocked = false;
let pendingSwitchTimer = null;
let fadeInClearTimer = null;
let bgmMonitorTimer = null;
let bgmTailFading = false;
let doorFadeTimer = null;
const fadeTokens = new WeakMap();

const BGM_TARGET_VOLUME = 0.88;
const BGM_FADE_IN_MS = 700;
const BGM_FADE_OUT_MS = 800;
const BGM_TAIL_FADE_SEC = 1.1;
const QUIZ_ANSWER = { q1: "B", q2: "A" };

function audioInit() {
  const unlock = () => {
    if (audioUnlocked) return;
    audioUnlocked = true;
    syncSceneAudio();
  };

  document.addEventListener("pointerdown", unlock, { once: true, passive: true });
  document.addEventListener("keydown", unlock, { once: true });

  // If browser allows autoplay, we can start immediately on intro scene.
  bgmAudio.play().then(() => {
    bgmAudio.pause();
    bgmAudio.currentTime = 0;
    audioUnlocked = true;
    syncSceneAudio();
  }).catch(() => {
    // ignore: user gesture will unlock audio
  });
}

function getActiveSceneId() {
  return scenes.find((scene) => scene.classList.contains("is-active"))?.id || "scene-intro";
}

function fadeAudioVolume(audio, to, durationMs, onDone) {
  const startVolume = Number.isFinite(audio.volume) ? audio.volume : 0;
  const from = Math.max(0, Math.min(1, startVolume));
  const target = Math.max(0, Math.min(1, to));
  const duration = Math.max(1, durationMs);
  const token = (fadeTokens.get(audio) || 0) + 1;
  fadeTokens.set(audio, token);
  const start = performance.now();

  function tick(now) {
    if (fadeTokens.get(audio) !== token) return;
    const progress = Math.min(1, (now - start) / duration);
    audio.volume = from + (target - from) * progress;

    if (progress < 1) {
      requestAnimationFrame(tick);
      return;
    }

    if (onDone) onDone();
  }

  requestAnimationFrame(tick);
}

function startBgmMonitor() {
  if (bgmMonitorTimer) return;

  bgmMonitorTimer = setInterval(() => {
    const activeSceneId = getActiveSceneId();
    if (activeSceneId !== "scene-intro") return;
    if (bgmAudio.paused || bgmTailFading) return;
    if (!Number.isFinite(bgmAudio.duration) || bgmAudio.duration <= 0) return;

    const remaining = bgmAudio.duration - bgmAudio.currentTime;
    if (remaining > BGM_TAIL_FADE_SEC) return;

    bgmTailFading = true;
    fadeAudioVolume(bgmAudio, 0, BGM_FADE_OUT_MS, () => {
      bgmAudio.pause();
      bgmAudio.currentTime = 0;
      bgmTailFading = false;

      if (getActiveSceneId() === "scene-intro") {
        playIntroBgm();
      }
    });
  }, 140);
}

function stopBgmMonitor() {
  if (!bgmMonitorTimer) return;
  clearInterval(bgmMonitorTimer);
  bgmMonitorTimer = null;
}

function playIntroBgm() {
  if (!audioUnlocked) return;

  const startPlay = () => {
    fadeAudioVolume(bgmAudio, BGM_TARGET_VOLUME, BGM_FADE_IN_MS);
    startBgmMonitor();
  };

  if (bgmAudio.paused) {
    bgmAudio.currentTime = 0;
    bgmAudio.play().then(startPlay).catch(() => {
      // ignore play rejection
    });
    return;
  }

  startPlay();
}

function stopIntroBgm() {
  stopBgmMonitor();

  if (bgmAudio.paused) return;

  fadeAudioVolume(bgmAudio, 0, BGM_FADE_OUT_MS, () => {
    bgmAudio.pause();
    bgmAudio.currentTime = 0;
  });
}

function playDoorSfx() {
  if (!audioUnlocked) return;

  if (doorFadeTimer) {
    clearTimeout(doorFadeTimer);
    doorFadeTimer = null;
  }

  doorAudio.pause();
  doorAudio.currentTime = 0;
  doorAudio.playbackRate = 1.12;
  doorAudio.volume = 0;

  doorAudio.play().then(() => {
    fadeAudioVolume(doorAudio, 1, 120);

    // Keep the transition sound short and punchy.
    doorFadeTimer = setTimeout(() => {
      fadeAudioVolume(doorAudio, 0, 520, () => {
        doorAudio.pause();
      });
      doorFadeTimer = null;
    }, 180);
  }).catch(() => {
    // ignore play rejection
  });
}

function syncSceneAudio() {
  const activeSceneId = getActiveSceneId();
  if (activeSceneId === "scene-intro") {
    playIntroBgm();
  } else {
    stopIntroBgm();
  }
}

function switchScene(sceneId, options = {}) {
  if (!validSceneIds.has(sceneId)) return;

  const { pushHistory = true, resetHistory = false } = options;

  if (resetHistory) {
    sceneHistory.length = 0;
    sceneHistory.push(sceneId);
  } else if (pushHistory) {
    const last = sceneHistory[sceneHistory.length - 1];
    if (last !== sceneId) {
      sceneHistory.push(sceneId);
    }
  }

  scenes.forEach((scene) => {
    scene.classList.toggle("is-active", scene.id === sceneId);
  });

  syncSceneAudio();
}

function switchSceneWithDoor(sceneId, options = {}) {
  if (!validSceneIds.has(sceneId)) return;

  playDoorSfx();

  if (pendingSwitchTimer) {
    clearTimeout(pendingSwitchTimer);
    pendingSwitchTimer = null;
  }
  if (fadeInClearTimer) {
    clearTimeout(fadeInClearTimer);
    fadeInClearTimer = null;
  }

  if (gameShell) {
    gameShell.classList.remove("scene-fade-in");
    gameShell.classList.add("scene-fade-out");
  }

  pendingSwitchTimer = setTimeout(() => {
    switchScene(sceneId, options);

    if (gameShell) {
      gameShell.classList.remove("scene-fade-out");
      gameShell.classList.add("scene-fade-in");

      fadeInClearTimer = setTimeout(() => {
        gameShell.classList.remove("scene-fade-in");
        fadeInClearTimer = null;
      }, SCENE_FADE_IN_MS);
    }

    pendingSwitchTimer = null;
  }, Math.max(SCENE_SWITCH_DELAY_MS, SCENE_FADE_OUT_MS));
}

function goBackToPreviousScene() {
  if (sceneHistory.length <= 1) return;

  const previousSceneId = sceneHistory[sceneHistory.length - 2];
  sceneHistory.pop();
  switchSceneWithDoor(previousSceneId, { pushHistory: false });
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  if (!audioUnlocked) {
    audioUnlocked = true;
  }

  if (button.id === "startGameBtn") {
    switchSceneWithDoor("scene-options");
    return;
  }

  if (button.dataset.action === "back") {
    goBackToPreviousScene();
    return;
  }

  if (button.id === "quizSubmitBtn") {
    const q1 = document.querySelector("input[name='d-q1']:checked")?.value || "";
    const q2 = document.querySelector("input[name='d-q2']:checked")?.value || "";
    let wrongCount = 0;

    if (q1 !== QUIZ_ANSWER.q1) wrongCount += 1;
    if (q2 !== QUIZ_ANSWER.q2) wrongCount += 1;

    if (wrongCount === 0) {
      switchSceneWithDoor("scene-d-success");
    } else {
      const failText = document.getElementById("quizFailText");
      if (failText) failText.textContent = `你答错了 ${wrongCount} 道题。`;
      switchSceneWithDoor("scene-d-fail");
    }
    return;
  }

  const target = button.dataset.target;
  if (!target) return;

  const goHome = target === "scene-intro";
  switchSceneWithDoor(target, { resetHistory: goHome });
});

syncSceneAudio();


