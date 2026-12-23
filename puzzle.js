if (!progress.opened) {
  location.replace("present.html#envelope");
} else {
  createCrossword();
}

function createCrossword() {
  const guide = document.querySelector("#puzzle-guide");
  const help = document.querySelector("#puzzle-help");
  guide.textContent = PUZZLE_HELP + "每题填入至少三个字母后检查，答错才会累计一次；每累计答错三次，就会按顺序显示并固定一个提示字母。";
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
  const attemptsKey = "grid-hint-attempts-v1";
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

  function loadAttempts() {
    try {
      return JSON.parse(progress.get(attemptsKey)) ?? {};
    } catch {
      return {};
    }
  }

  function saveAttempts() {
    try {
      progress.set(attemptsKey, JSON.stringify(Object.fromEntries(
        rows.map(({ gift, attempts }) => [gift.id, attempts])
      )));
    } catch {
      // Hints still work for this visit if storage is unavailable.
    }
  }

  function revealLetters({ gift, cells, attempts }) {
    const count = Math.min(gift.answer.length, Math.floor(attempts / 3));
    for (let index = 0; index < count; index++) {
      const cell = cells[index];
      cell.value = gift.answer[index];
      if (cell.readOnly) continue;
      cell.readOnly = true;
      cell.classList.add("hint-cell");
      cell.title = "提示字母";
      cell.setAttribute("aria-label", cell.getAttribute("aria-label") + "，提示字母");
    }
  }

  grid.style.setProperty("--columns", words.length);
  grid.style.setProperty("--rows", rowCount);
  grid.style.setProperty("--cross-row", crossRow);
  const draft = loadDraft();
  const attempts = loadAttempts();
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
    // The seven-cell draft for 05 omitted the second A, before GE.
    if (gift.id === 5 && typeof saved === "string" && saved.length === 7) {
      saved = saved === "MARRIGE" ? gift.answer : saved.slice(0, 5) + "_" + saved.slice(5);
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
        if (event.key === "Backspace" && (!cell.value || cell.readOnly)) {
          event.preventDefault();
          const previous = cells.slice(0, index).reverse().find(cell => !cell.readOnly);
          if (previous) {
            previous.value = "";
            previous.focus();
            recordEdit();
          }
        }
      });
      cells.push(cell);
      answer.append(cell);
    }

    const rowLabel = document.createElement("button");
    rowLabel.type = "button";
    rowLabel.className = "puzzle-row-number";
    rowLabel.textContent = gift.id;
    rowLabel.setAttribute("aria-label", "查看 " + gift.id + " 号" + gift.name + "的提示");
    if (gift.id === 6) {
      const six = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      six.setAttribute("viewBox", "0 0 24 30");
      six.setAttribute("class", "handwritten-six");
      six.setAttribute("aria-hidden", "true");
      const stroke = document.createElementNS("http://www.w3.org/2000/svg", "path");
      stroke.setAttribute("d", "M18 4C12 2 6 10 5 18C4 24 8 28 13 26C20 24 19 17 14 16C10 15 6 18 6 22");
      six.append(stroke);
      rowLabel.textContent = "";
      rowLabel.append(six);
    }
    rowLabel.onclick = () => focusWord(cells);
    entry.append(rowLabel, answer);
    grid.append(entry);
    const savedAttempts = attempts?.[gift.id];
    const row = {
      gift, cells,
      attempts: Number.isSafeInteger(savedAttempts) && savedAttempts > 0
        ? Math.min(savedAttempts, gift.answer.length * 3) : 0,
    };
    revealLetters(row);
    rows.push(row);
  }

  // Draw each shared edge only once, avoiding doubled borders between columns.
  const edges = new Set();
  for (const { gift, cells } of rows) {
    const x = gift.row, top = crossRow - gift.letter;
    for (let y = top; y < top + cells.length; y++) {
      edges.add(`M${x} ${y}H${x + 1}`);
      edges.add(`M${x} ${y + 1}H${x + 1}`);
      edges.add(`M${x} ${y}V${y + 1}`);
      edges.add(`M${x + 1} ${y}V${y + 1}`);
    }
  }
  const lines = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  lines.setAttribute("class", "puzzle-grid-lines");
  lines.setAttribute("viewBox", `0 0 ${words.length} ${rowCount}`);
  lines.setAttribute("preserveAspectRatio", "none");
  lines.setAttribute("aria-hidden", "true");
  const borders = document.createElementNS("http://www.w3.org/2000/svg", "path");
  borders.setAttribute("d", [...edges].join(""));
  borders.setAttribute("vector-effect", "non-scaling-stroke");
  lines.append(borders);
  grid.append(lines);

  const period = document.createElement("span");
  period.className = "cross-period";
  period.textContent = "o";
  grid.append(period);

  function focusWord(cells) {
    (cells.find(cell => !cell.readOnly && !cell.value)
      ?? cells.find(cell => !cell.readOnly) ?? cells[0]).focus();
  }

  function recordEdit() {
    status.textContent = "";
    message.textContent = "";
    saveDraft();
  }

  function putLetters(cells, index, value) {
    const incoming = letters(value);
    // A whole-word paste keeps its positions; partial input skips hint cells.
    const wholeWord = incoming.length >= cells.length;
    if (!cells[index].readOnly) cells[index].value = "";
    let cursor = wholeWord ? 0 : index;
    for (const letter of incoming) {
      if (!wholeWord) while (cells[cursor]?.readOnly) cursor++;
      if (!cells[cursor]) break;
      if (!cells[cursor].readOnly) cells[cursor].value = letter;
      cursor++;
    }
    if (incoming) {
      const next = cells.slice(cursor).find(cell => !cell.readOnly)
        ?? [...cells].reverse().find(cell => !cell.readOnly) ?? cells[0];
      next.focus();
      next.select();
    }
    recordEdit();
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const revealed = [];
    for (const row of rows) {
      const filled = row.cells.filter(cell => letters(cell.value)).length;
      if (filled < 3 || isCorrect(row)) continue;
      const before = Math.floor(row.attempts / 3);
      row.attempts = Math.min(row.attempts + 1, row.gift.answer.length * 3);
      revealLetters(row);
      if (Math.floor(row.attempts / 3) > before) revealed.push(numberOf(row.gift.id));
    }
    saveAttempts();
    saveDraft();
    const correct = rows.filter(isCorrect).length;
    status.textContent = `解谜进度 ${correct}/${rows.length}`;
    message.textContent = revealed.length ? revealed.join("、") + " 号字谜已增加字母提示。" : "";
    if (correct !== rows.length) return;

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
