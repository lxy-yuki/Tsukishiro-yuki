// A shared preference and cursor for all music pages; no player data is sent.
const MusicState = (() => {
  const key = "missing-christmas-story-v1:music-v1";
  let cache;
  function normalize(value = {}) {
    return {
      enabled: typeof value.enabled === "boolean" ? value.enabled : true,
      effects: typeof value.effects === "boolean" ? value.effects : true,
      position: Number.isFinite(value.position) && value.position >= 0 ? value.position : 0,
      at: Number.isFinite(value.at) ? value.at : Date.now(),
      owner: typeof value.owner === "string" ? value.owner : "",
      playing: value.playing === true && value.enabled !== false,
    };
  }
  function read() {
    for (const name of ["localStorage", "sessionStorage"]) {
      try {
        const raw = window[name].getItem(key);
        if (raw) return cache = normalize(JSON.parse(raw) || {});
      } catch { /* A restricted store falls back to the next one. */ }
    }
    return cache ?? normalize();
  }
  function write(value) {
    cache = normalize({ ...read(), ...value });
    for (const name of ["localStorage", "sessionStorage"]) {
      try { window[name].setItem(key, JSON.stringify(cache)); break; } catch { /* Try the next store. */ }
    }
    return cache;
  }
  function start() {
    return write({ enabled: true, effects: true, position: 0, playing: false, owner: "", at: Date.now() });
  }
  return { key, read, write, start };
})();
