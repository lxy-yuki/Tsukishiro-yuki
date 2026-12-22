const music = document.querySelector("#christmas-music");
const soundToggle = document.querySelector(".sound-toggle");
let musicEnabled = true;
let effectsEnabled = true;
music.volume = 0.43;

// Two side-by-side windows can both be visible. Let the one playing most
// recently take over, without turning off the other page's speaker switch.
const musicChannel = typeof BroadcastChannel === "function"
  ? new BroadcastChannel("missing-christmas-music") : null;
if (musicChannel) {
  musicChannel.onmessage = () => music.pause();
  music.addEventListener("playing", () => {
    if (musicEnabled && !document.hidden) musicChannel.postMessage("playing");
  });
}

function updateSoundButton(blocked = false) {
  soundToggle.setAttribute("aria-pressed", String(musicEnabled));
  soundToggle.title = !musicEnabled ? "开启背景音乐"
    : blocked ? "点击页面其他位置即可播放音乐" : "关闭背景音乐";
}

// Stop only the looping track. Keep the player's preference for sound effects.
function stopMusicForFinale() {
  musicEnabled = false;
  music.pause();
  music.currentTime = 0;
  updateSoundButton();
  musicChannel?.postMessage("pause");
}

async function playMusic() {
  if (!musicEnabled || document.hidden || !music.paused) return;
  try {
    await music.play();
    if (!musicEnabled || document.hidden) music.pause();
    updateSoundButton();
  } catch (error) {
    // A pause during navigation can also abort a pending play().
    if (error.name === "NotAllowedError") updateSoundButton(true);
  }
}

soundToggle.addEventListener("click", () => {
  musicEnabled = !musicEnabled;
  effectsEnabled = musicEnabled;
  updateSoundButton();
  if (musicEnabled) playMusic();
  else music.pause();
});

function startOnInteraction(event) {
  if (!soundToggle.contains(event.target)) playMusic();
}

document.addEventListener("click", startOnInteraction, true);
document.addEventListener("keydown", startOnInteraction, true);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) music.pause();
  else playMusic();
});
window.addEventListener("pagehide", () => music.pause());
window.addEventListener("pageshow", playMusic);
window.addEventListener("focus", playMusic);

updateSoundButton();
playMusic();
