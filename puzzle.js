if (!progress.opened) {
  location.replace("present.html#envelope");
} else {
  createCrossword();
}

function createCrossword() {
  const guide = document.querySelector("#puzzle-guide");
  const help = document.querySelector("#puzzle-help");
  guide.textContent = PUZZLE_HELP;
  help.addEventListener("click", () => {
    const before = help.getBoundingClientRect().top;
    guide.hidden = !guide.hidden;
    // Keep the buttons in place when the narrow layout grows above them.
    const shift = help.getBoundingClientRect().top - before;
    if (Math.abs(shift) > 1) window.scrollBy(0, shift);
    help.setAttribute("aria-expanded", String(!guide.hidden));
  });
  const words = PUZZLE_ORDER.map(id => GIFTS.find(g => g.id === id)).map((g, index)=>({
    id:g.id, row:index, name:g.name, clue:MEMORIES[g.id][1],
    answer:MEMORIES[g.id][2], letter:MEMORIES[g.id][3]
  }));
  const grid = document.querySelector("#puzzle-grid");
  const message = document.querySelector("#puzzle-result");
  const form = document.querySelector("#puzzle-form");
  const status = document.querySelector("#puzzle-status");
  const hint = document.querySelector("#cross-hint");
  function showHint(gift) {
    hint.hidden=false;
    hint.textContent=hintText(numberOf(gift.id)+" · "+(progress.solved(gift.id) ? gift.clue : "请先解开"+gift.name+"的物品谜题，找回这段回忆"));
  }
  const draftKey = "grid-v4";
  const crossRow = Math.max(...words.map((gift) => gift.letter));
  const rowCount = Math.max(...words.map((gift) => crossRow - gift.letter + gift.answer.length));
  const rows = [];

  function letters(value) {
    return value.normalize("NFKD").replace(/[^A-Za-z]/g, "").toUpperCase();
  }

  function loadDraft() {
    try {
      return JSON.parse(progress.get(draftKey)) ?? {};
    } catch {
      return {};
    }
  }

  function saveDraft() {
    const draft = Object.fromEntries(rows.map(({ gift, cells }) => [
      gift.row, cells.map((cell) => cell.value || "_").join(""),
    ]));
    try {
      progress.set(draftKey, JSON.stringify(draft));
    } catch {
      // Filling and checking still work if this browser disables storage.
    }
  }

  grid.style.setProperty("--columns", words.length);
  grid.style.setProperty("--rows", rowCount);
  grid.style.setProperty("--cross-row", crossRow);
  const draft = loadDraft();
  const prefix = document.createElement("span");
  prefix.className = "cross-prefix";
  prefix.textContent = "give me";
  grid.append(prefix);

  for (const gift of [...words].sort((a, b) => a.row - b.row)) {
    const entry = document.createElement("div");
    const cells = [];
    entry.className = "puzzle-row";
    entry.style.setProperty("--offset", crossRow - gift.letter);
    entry.setAttribute("role", "group");
    entry.setAttribute("aria-label", gift.id + " 号谜题，" + gift.answer.length + " 个字母");

    const answer = document.createElement("div");
    answer.className = "puzzle-word";
    let saved = draft[gift.row];
    // Keep drafts from the previous eight-cell version of clue 05.
    if (gift.id === 5 && typeof saved === "string" && saved.length === 8) {
      saved = saved === "MARRIAGE" ? gift.answer : saved.slice(0, gift.answer.length);
    }
    for (let index = 0; index < gift.answer.length; index++) {
      const cell = document.createElement("input");
      const cross = index === gift.letter;
      cell.type = "text";
      cell.name = "gift-" + gift.id + "-" + (index + 1);
      cell.autocapitalize = "characters";
      cell.spellcheck = false;
      cell.enterKeyHint = "done";
      cell.setAttribute("aria-label", gift.id + " 号第 " + (index + 1) + " 格" + (cross ? "，金色格" : ""));
      if (cross) cell.classList.add("cross-cell");
      if (typeof saved === "string" && saved.length === gift.answer.length) {
        cell.value = letters(saved[index]).slice(0, 1);
      }

      cell.addEventListener("focus", () => { cell.select(); showHint(gift); });
      cell.addEventListener("input", (event) => {
        if (event.isComposing) return;
        // A click can put the caret beside an existing letter instead of selecting it.
        putLetters(cells, index, event.data ?? cell.value);
      });
      cell.addEventListener("compositionend", () => putLetters(cells, index, cell.value));
      cell.addEventListener("paste", (event) => {
        event.preventDefault();
        putLetters(cells, index, event.clipboardData.getData("text"));
      });
      cell.addEventListener("keydown", (event) => {
        if (event.isComposing) return;
        // Retain the existing previous/next keys and support vertical entry.
        const delta = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (delta) {
          event.preventDefault();
          cells[index + delta]?.focus();
        }
        if (event.key === "Backspace" && !cell.value && index > 0) {
          event.preventDefault();
          cells[index - 1].value = "";
          cells[index - 1].focus();
          recordEdit();
        }
      });
      cells.push(cell);
      answer.append(cell);
    }

    const rowLabel = document.createElement("button");
    rowLabel.type = "button";
    rowLabel.className = "puzzle-row-number";
    rowLabel.textContent = gift.id;
    rowLabel.setAttribute("aria-label", "查看" + gift.name + "的提示");
    rowLabel.onclick = () => focusWord(cells);
    entry.append(rowLabel, answer);
    grid.append(entry);
    rows.push({ gift, cells });
  }

  const period = document.createElement("span");
  period.className = "cross-period";
  period.textContent = "o";
  grid.append(period);

  function focusWord(cells) {
    (cells.find(cell => !cell.value) ?? cells[0]).focus();
  }

  function recordEdit() {
    status.textContent = "";
    message.textContent = "";
    saveDraft();
  }

  function putLetters(cells, index, value) {
    const incoming = letters(value);
    cells[index].value = "";
    for (let offset = 0; offset < incoming.length && cells[index + offset]; offset++) {
      cells[index + offset].value = incoming[offset];
    }
    if (incoming) {
      const next = cells[Math.min(cells.length - 1, index + incoming.length)];
      next.focus();
      next.select();
    }
    recordEdit();
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const correct = rows.filter(isCorrect).length;
    status.textContent = `解谜进度 ${correct}/${rows.length}`;
    message.textContent = "";
    if (correct !== rows.length) return;

    saveDraft();
    progress.set("crossword-v4");
    updateResult();
    finale.open([prefix, ...goldCells, period]);
  });

  function isCorrect({ gift, cells }) {
    const word = cells.map(cell => cell.value).join("");
    return word === gift.answer;
  }

  const goldCells = rows.map(({ gift, cells }) => cells[gift.letter]);
  // Restoring an old solution must never start (or replay) the card.
  function updateResult() {
    if (progress.get("crossword-v4") !== "yes") return;
    const missing = words.filter(g => !progress.solved(g.id)).map(g => numberOf(g.id));
    const reminder = missing.length ? "还需解开 " + missing.join("、") + " 号物品谜题。" : "";
    document.querySelector(".back-box").textContent = missing.length ? "返回礼物箱" : "返回查看 09 号纸箱";
    finale.setNext(reminder);
    if (rows.every(isCorrect)) {
      const extracted = goldCells.map(cell => cell.value).join("").toLowerCase();
      message.textContent = prefix.textContent + " " + extracted + period.textContent
        + " · 给我后悔药" + (reminder ? " · " + reminder : "");
    }
  }
  window.addEventListener("pageshow", updateResult);
  window.addEventListener("storage", e => {
    if (e.key?.includes("gift-")) updateResult();
  });
}
