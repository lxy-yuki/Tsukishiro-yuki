// The ending pauses for two player clicks before revealing the card.
const finale = (() => {
  const dialog = document.querySelector("#finale");
  const find = selector => dialog.querySelector(selector);
  const wish = find(".wish");
  const prefix = find(".wish-prefix");
  const pinyin = find(".wish-pinyin");
  const hanzi = find(".wish-hanzi");
  const wishStage = find(".wish-stage");
  const cardStage = find(".card-stage");
  const replay = find("#replay-finale");
  find("#ending-discussion").href = FORUM_DISCUSSION_URL;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let sources = [];
  let animations = [];
  let generation = 0;
  let audio, chimes, translationChimes;

  function setNext() {
    find("#finale-next").href = "present.html";
    find("#finale-next span").textContent = "返回礼物箱";
  }

  // A short music-box phrase in the same key (D major) as the looping track.
  function hush() {
    chimes?.disconnect();
    chimes = null;
    translationChimes?.disconnect();
    translationChimes = null;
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

  // Replay the first half of the original 5.05-second phrase on the translation click.
  function playTranslationChimes() {
    if (!window.AudioContext || !effectsEnabled || document.hidden) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === "suspended") audio.resume().catch(() => {});
      translationChimes?.disconnect();
      const mix = audio.createGain();
      translationChimes = mix;
      mix.connect(audio.destination);
      const start = audio.currentTime;
      const half = (3.5 + 1.55) / 2;
      // Fade only the end of this excerpt, avoiding a hard audio cut.
      mix.gain.setValueAtTime(1, start);
      mix.gain.setValueAtTime(1, start + half - .08);
      mix.gain.linearRampToValueAtTime(0, start + half);
      const notes = [
        ...[74, 78, 81, 86, 85, 81, 78, 76].map((midi, index) => [.105 * index, midi, .032]),
        [1.02, 81, .045], [2.08, 86, .05],
      ];
      for (const [delay, midi, volume] of notes) {
        const time = start + delay;
        const hz = 440 * 2 ** ((midi - 69) / 12);
        for (const [ratio, level, duration] of [[1, volume, 1.55], [2.01, volume * .2, .42]]) {
          const bell = audio.createOscillator();
          const envelope = audio.createGain();
          bell.frequency.value = hz * ratio;
          envelope.gain.setValueAtTime(0, time);
          envelope.gain.linearRampToValueAtTime(level, time + .012);
          envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
          bell.connect(envelope).connect(mix);
          bell.start(time);
          bell.stop(Math.min(time + duration, start + half));
        }
      }
    } catch {
      translationChimes?.disconnect();
      translationChimes = null;
    }
  }

  document.addEventListener("visibilitychange", () => { if (document.hidden) hush(); });

  function cancelAnimations() {
    generation++;
    for (const effect of animations) {
      effect.onfinish = null;
      effect.cancel();
    }
    animations = [];
  }

  function animate(element, frames, duration, delay = 0, easing = "ease", done) {
    const current = generation;
    const effect = element.animate(frames, { duration, delay, easing, fill: "both" });
    animations.push(effect);
    if (done) effect.onfinish = () => { if (generation === current && dialog.open) done(); };
    return effect;
  }

  // Each glyph has three positions: its own square, the line in the dark,
  // then the ink on the letter. The apparent full stop arrives last.
  function gatherLetters() {
    const line = wish.getBoundingClientRect();
    const scale = Math.min(1.8, innerWidth * .85 / line.width);
    const centerX = line.left + line.width / 2;
    const centerY = line.top + line.height / 2;
    const glyphs = [prefix, ...pinyin.children];
    const paper = glyphs.map(el => el.getBoundingClientRect());
    const cells = sources.map(el => el.getBoundingClientRect());
    const glow = "0 0 18px #ffc763aa, 0 1px 4px #43201099";
    glyphs.forEach((el, i) => {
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

  function renderPinyin() {
    wish.classList.remove("is-chinese");
    pinyin.replaceChildren(...sources.slice(1).map(source => {
      const glyph = document.createElement("span");
      glyph.textContent = (source.value || source.textContent).toLowerCase();
      return glyph;
    }));
  }

  function showPinyin() {
    cancelAnimations();
    dialog.dataset.stage = "pinyin";
    wishStage.hidden = false;
    wishStage.inert = false;
    cardStage.hidden = true;
    wishStage.setAttribute("aria-label", "Give Me houhuiyao");
    replay.querySelector("span").textContent = "再看一遍";
    wishStage.focus({ preventScroll: true });
  }

  function showCard() {
    cancelAnimations();
    dialog.dataset.stage = "card";
    wishStage.hidden = true;
    cardStage.hidden = false;
    if (!reducedMotion.matches && cardStage.animate) {
      animate(cardStage, [{ opacity: 0, transform: "translateY(12px)" },
        { opacity: 1, transform: "none" }], 950);
    }
    find(".keepsake").focus({ preventScroll: true });
  }

  function advance() {
    if (dialog.dataset.stage === "pinyin") {
      dialog.dataset.stage = "translating";
      playTranslationChimes();
      const finish = () => {
        wish.classList.add("is-chinese");
        cancelAnimations();
        dialog.dataset.stage = "chinese";
        wishStage.setAttribute("aria-label", "Give Me 后悔药");
      };
      if (reducedMotion.matches || !pinyin.animate) finish();
      else {
        // Keep the original pinyin in layout so the prefix and suffix width never move.
        animate(pinyin, [{opacity:1},{opacity:0}], 700, 0, "ease-in-out");
        animate(hanzi, [{opacity:0},{opacity:1}], 700, 0, "ease-in-out", finish);
      }
    } else if (dialog.dataset.stage === "chinese") {
      dialog.dataset.stage = "fading";
      wishStage.inert = true;
      if (reducedMotion.matches || !wish.animate) showCard();
      else animate(find(".wish-line"), [{ opacity: 1 }, { opacity: 0 }], 1000, 0, "ease", showCard);
    }
  }

  function play() {
    cancelAnimations();
    renderPinyin();
    dialog.dataset.stage = "intro";
    wishStage.hidden = false;
    wishStage.inert = true;
    cardStage.hidden = true;
    dialog.scrollTop = 0;
    replay.querySelector("span").textContent = "跳过动画";
    playChimes();
    if (reducedMotion.matches || !wish.animate) { showPinyin(); return; }

    gatherLetters();
    sources.slice(1, -1).forEach((element, index) => {
      animate(element, [{}, { backgroundColor: "#ffd263", color: "#6f291d",
        boxShadow: "0 0 19px #ffd06b", transform: "translateY(-3px)" },
        { backgroundColor: "#ffe395", color: "#6f291d" }], 380, index * 105);
    });
    animate(find(".winter-night"), [{ opacity: 0 }, { opacity: 1 }], 760, 645);
    // Preserve the original letter/chime timing, then hold before drawing the underline.
    animate(find(".pen-stroke"), [{ opacity: 0 }, { opacity: 1 }], 300, 4100);
    animate(find(".pen-stroke path"), [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
      650, 4200, "ease", showPinyin);
  }

  function open(elements) {
    if (dialog.open) return;
    stopMusicForFinale();
    sources = elements;
    setNext();
    dialog.showModal();
    play();
  }

  replay.onclick = () => {
    if (dialog.dataset.stage === "intro") showPinyin();
    else play();
  };
  find("#close-finale").onclick = () => dialog.close();
  dialog.addEventListener("click", event => {
    if (!event.target.closest(".finale-tools, a, button")) advance();
  });
  dialog.addEventListener("keydown", event => {
    if ((event.key === "Enter" || event.key === " ") && !event.repeat
      && !event.target.closest(".finale-tools, a, button")) {
      event.preventDefault();
      advance();
    }
  });
  dialog.addEventListener("close", () => {
    cancelAnimations();
    hush();
    dialog.dataset.stage = "closed";
  });
  window.addEventListener("pagehide", () => {
    hush();
    if (dialog.open) dialog.close();
  });
  return { open, setNext };
})();
