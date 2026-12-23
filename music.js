const music = document.querySelector("#christmas-music");
const soundToggle = document.querySelector(".sound-toggle");
const musicPage = Math.random().toString(36).slice(2);
let musicEnabled = MusicState.read().enabled;
let effectsEnabled = MusicState.read().effects;
let startingMusic = false;
let lastMusicSave = 0;
let pendingMusicPosition;
music.volume = 0.43;
const musicChannel = typeof BroadcastChannel === "function"
  ? new BroadcastChannel("missing-christmas-music") : null;

function updateSoundButton(blocked = false) {
  soundToggle.setAttribute("aria-pressed", String(musicEnabled));
  soundToggle.title = !musicEnabled ? "开启背景音乐"
    : blocked ? "点击页面其他位置即可播放音乐" : "关闭背景音乐";
}

function applyMusicState(state) {
  musicEnabled = state.enabled;
  effectsEnabled = state.effects;
  if (!musicEnabled || (state.playing && state.owner !== musicPage)) music.pause();
  updateSoundButton();
}

function shareMusicState(value) {
  const state = MusicState.write(value);
  musicChannel?.postMessage(state);
  applyMusicState(state);
  return state;
}

function saveMusicPosition(playing = !music.paused) {
  if (MusicState.read().owner !== musicPage) return;
  MusicState.write({ position: music.currentTime, playing, at: Date.now() });
}

function restoreMusicPosition(state) {
  let position = state.position;
  if (state.playing) position += Math.max(0, Date.now() - state.at) / 1000;
  if (Number.isFinite(music.duration) && music.duration > 0) position %= music.duration;
  if (music.readyState > 0) {
    music.currentTime = position;
    pendingMusicPosition = undefined;
  } else pendingMusicPosition = position;
}
music.addEventListener("loadedmetadata", () => {
  if (pendingMusicPosition === undefined) return;
  const duration = music.duration;
  music.currentTime = Number.isFinite(duration) && duration > 0
    ? pendingMusicPosition % duration : pendingMusicPosition;
  pendingMusicPosition = undefined;
});

async function playMusic() {
  const state = MusicState.read();
  musicEnabled = state.enabled;
  effectsEnabled = state.effects;
  updateSoundButton();
  if (!musicEnabled || document.hidden || !music.paused || startingMusic) return;
  startingMusic = true;
  restoreMusicPosition(state);
  try {
    await music.play();
    if (!MusicState.read().enabled || document.hidden) {
      music.pause();
      return;
    }
    shareMusicState({ owner: musicPage, playing: true, position: music.currentTime, at: Date.now() });
  } catch (error) {
    if (error.name === "NotAllowedError") updateSoundButton(true);
  } finally {
    startingMusic = false;
  }
}

// End the looping track without losing its cursor or the effects preference.
function stopMusicForFinale() {
  saveMusicPosition(false);
  music.pause();
  shareMusicState({ enabled: false, effects: effectsEnabled, playing: false });
}

soundToggle.addEventListener("click", () => {
  saveMusicPosition(false);
  const enabled = !MusicState.read().enabled;
  shareMusicState({ enabled, effects: enabled, playing: false });
  if (enabled) playMusic();
});

function startOnInteraction(event) {
  if (!soundToggle.contains(event.target)) playMusic();
}
document.addEventListener("click", startOnInteraction, true);
document.addEventListener("keydown", startOnInteraction, true);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    saveMusicPosition(false);
    music.pause();
  } else playMusic();
});
window.addEventListener("pagehide", () => { saveMusicPosition(false); music.pause(); });
window.addEventListener("pageshow", playMusic);
window.addEventListener("focus", playMusic);
music.addEventListener("timeupdate", () => {
  if (!music.paused && Date.now() - lastMusicSave >= 1000) {
    saveMusicPosition();
    lastMusicSave = Date.now();
  }
});
if (musicChannel) musicChannel.onmessage = event => {
  if (event.data && typeof event.data.enabled === "boolean") applyMusicState(MusicState.read());
};
window.addEventListener("storage", event => {
  if (event.key === MusicState.key) applyMusicState(MusicState.read());
});
playMusic();
