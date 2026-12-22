// Keep the crossword in place while the card is open.
const finale = (() => {
  const dialog = document.querySelector("#finale");
  const find = selector => dialog.querySelector(selector);
  const wish = find(".wish");
  const replay = find("#replay-finale");
  find("#ending-discussion").href = FORUM_DISCUSSION_URL;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let sources = [];
  let animations = [];
  let audio, chimes;

  function setNext(reminder) {
    const missing = find("#finale-missing");
    missing.hidden = !reminder;
    missing.textContent = reminder;
    find("#finale-next").href = reminder ? "present.html" : "present.html#gift-9";
    find("#finale-next span").textContent = reminder ? "返回礼物箱" : "查看 09 号纸箱";
  }

  // A short music-box phrase in the same key (D major) as the looping track.
  function hush() {
    chimes?.disconnect();
    chimes = null;
  }
  function playChimes() {
    hush();
    if (!window.AudioContext || !effectsEnabled || document.hidden) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === "suspended") audio.resume().catch(hush);
      chimes = audio.createGain();
      chimes.connect(audio.destination);
      const start = audio.currentTime;
      function note(delay, midi, volume) {
        const t = start + delay;
        const hz = 440 * 2 ** ((midi - 69) / 12);
        for (const [ratio, level, duration] of [[1, volume, 1.55], [2.01, volume * .2, .42]]) {
          const bell = audio.createOscillator();
          const envelope = audio.createGain();
          bell.frequency.value = hz * ratio;
          envelope.gain.setValueAtTime(0, t);
          envelope.gain.linearRampToValueAtTime(level, t + .012);
          envelope.gain.exponentialRampToValueAtTime(.0001, t + duration);
          bell.connect(envelope).connect(chimes);
          bell.start(t);
          bell.stop(t + duration);
        }
      }
      [74, 78, 81, 86, 85, 81, 78, 76].forEach((pitch, i) => note(.105 * i, pitch, .032));
      note(1.02, 81, .045);
      note(2.08, 86, .05);
      note(2.65, 69, .035);
      note(2.86, 74, .04);
      note(3.07, 78, .04);
      note(3.5, 81, .035);
    } catch {
      // A browser can disallow audio even after a button press.
      hush();
    }
  }

  document.addEventListener("visibilitychange", () => { if (document.hidden) hush(); });

  function animate(element, frames, duration, delay = 0, easing = "ease") {
    const effect = element.animate(frames, { duration, delay, easing, fill: "both" });
    animations.push(effect);
    return effect;
  }
  function reveal(selector, delay, duration = 550) {
    return animate(find(selector), [{ opacity: 0, transform: "translateY(8px)" },
      { opacity: 1, transform: "none" }], duration, delay);
  }

  // Each glyph has three positions: its own square, the line in the dark,
  // then the ink on the letter. The apparent full stop arrives last.
  function gatherLetters() {
    const line = wish.getBoundingClientRect();
    const scale = Math.min(1.8, innerWidth * .85 / line.width);
    const centerX = line.left + line.width / 2;
    const centerY = line.top + line.height / 2;
    const paper = [...wish.children].map(el => el.getBoundingClientRect());
    const cells = sources.map(el => el.getBoundingClientRect());
    const glow = "0 0 18px #ffc763aa, 0 1px 4px #43201099";
    [...wish.children].forEach((el, i) => {
      const source = cells[i];
      const dest = paper[i];
      const x = dest.left + dest.width / 2;
      const y = dest.top + dest.height / 2;
      const dx = innerWidth / 2 + (x - centerX) * scale - x;
      const dy = innerHeight * .47 + (y - centerY) * scale - y;
      const from = `translate(${source.left + source.width / 2 - x}px,${source.top + source.height / 2 - y}px) scale(${Math.min(source.height / dest.height, 1)})`;
      const middle = `translate(${dx}px,${dy}px) scale(${scale})`;
      const last = i === sources.length - 1;
      const bright = { color: last ? "#ffb963" : "#ffedbc", textShadow: glow };
      const em = dest.height * scale;
      const dot = `translate(${dx + .09*em}px,${dy + .17*em}px) scale(${scale * .55})`;
      const hop = `translate(${dx + .06*em}px,${dy - .32*em}px) scale(${scale * 1.18})`;
      // Travel as a line so that adjacent letters never pass through one another.
      animate(el, [
        { opacity: 0, transform: from, color: "#ffe793", offset: 0 },
        { opacity: 1, transform: from, ...bright, offset: .05, easing: "ease-in-out" },
        { transform: last ? dot : middle, ...bright, offset: .29 },
        ...(last ? [
          { transform: dot, offset: .34, easing: "ease-out" },
          { transform: hop, offset: .41, easing: "ease-in" },
          { transform: middle, offset: .48 },
        ] : []),
        { transform: middle, ...bright, offset: .65, easing: "ease-in-out" },
        { opacity: 1, transform: "none", color: getComputedStyle(el).color, textShadow: "none", offset: 1 },
      ], 2560, 850, "linear");
    });
  }

  function finishIntro() {
    hush();
    for (const effect of animations) effect.cancel();
    animations = [];
    replay.querySelector("span").textContent = "再看一遍";
    dialog.classList.remove("opening");
    find(".finale-actions").inert = false;
    find(".letter-copy").inert = false;
  }

  function play() {
    playChimes();
    if (reducedMotion.matches || !dialog.animate) return;
    dialog.classList.add("opening");
    find(".finale-actions").inert = true;
    find(".letter-copy").inert = true;
    replay.querySelector("span").textContent = "跳过动画";
    dialog.scrollTop = 0;

    gatherLetters();
    sources.slice(1, -1).forEach((el, i) => {
      animate(el, [{}, { backgroundColor: "#ffd263", color: "#6f291d",
        boxShadow: "0 0 19px #ffd06b", transform: "translateY(-3px)" },
        { backgroundColor: "#ffe395", color: "#6f291d" }], 380, i * 105);
    });
    animate(find(".winter-night"), [{ opacity: 0 }, { opacity: 1 }], 760, 645);
    animate(find(".letter-paper"), [{ opacity: 0 }, { opacity: 1 }], 750, 2530);
    animate(find(".pen-stroke path"), [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 670, 3360);
    reveal("#finale-title", 3040);
    reveal("#finale-answer", 3510);
    reveal(".afterthought p:first-child", 3980);
    reveal(".afterthought p:nth-child(2)", 4720);
    reveal(".signoff", 5120);
    reveal(".finale-actions", 5300, 500).onfinish = finishIntro;
  }

  function open(elements) {
    if (dialog.open) return;
    stopMusicForFinale();
    sources = elements;
    wish.replaceChildren(...sources.map((source, i) => {
      const glyph = document.createElement("span");
      glyph.textContent = i === 0 ? "Give me" : (source.value || source.textContent).toLowerCase();
      return glyph;
    }));
    find("#finale-answer span").textContent = wish.firstChild.textContent + " " +
      [...wish.children].slice(1).map(el => el.textContent).join("") + "，";
    dialog.showModal();
    play();
  }

  replay.onclick = () => {
    if (animations.length) finishIntro();
    else play();
  };
  find("#close-finale").onclick = () => dialog.close();
  dialog.addEventListener("close", finishIntro);
  window.addEventListener("pagehide", () => {
    hush();
    if (dialog.open) dialog.close();
  });
  return { open, setNext };
})();
