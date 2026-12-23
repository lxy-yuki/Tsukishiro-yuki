const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");

// Exercise the real page scripts and event handlers without a browser dependency.
class Element {
  constructor(tag, document) {
    this.tagName = tag;
    this.document = document;
    this.children = [];
    this.attributes = new Map();
    this.listeners = new Map();
    this.value = "";
    this.textContent = "";
    this.readOnly = false;
    this.className = "";
    this.style = { setProperty() {} };
    this.classList = {
      add: name => {
        if (!this.classList.contains(name)) this.className += " " + name;
      },
      contains: name => this.className.split(/\s+/).includes(name),
    };
  }
  append(...children) { this.children.push(...children); }
  setAttribute(name, value) { this.attributes.set(name, value); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  addEventListener(name, handler) {
    const handlers = this.listeners.get(name) ?? [];
    handlers.push(handler);
    this.listeners.set(name, handlers);
  }
  emit(type, details = {}) {
    const event = { preventDefault() { this.defaultPrevented = true; }, ...details };
    for (const handler of this.listeners.get(type) ?? []) handler(event);
    return event;
  }
  focus() { this.document.activeElement = this; this.emit("focus"); }
  select() {}
  getBoundingClientRect() { return { top: 0 }; }
}

function openPuzzle(store = new Map(), { blockedStorage = false } = {}) {
  const elements = new Map();
  const document = {
    createElement(tag) { return new Element(tag, document); },
    createElementNS(namespace, tag) { return new Element(tag, document); },
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, new Element("div", document));
      return elements.get(selector);
    },
  };
  const storage = {
    getItem(key) {
      if (blockedStorage) throw new Error("Storage blocked");
      return store.get(key) ?? null;
    },
    setItem(key, value) {
      if (blockedStorage) throw new Error("Storage blocked");
      store.set(key, value);
    },
  };
  const openedFinales = [];
  const context = vm.createContext({
    document,
    window: { localStorage: storage, sessionStorage: storage, addEventListener() {}, scrollBy() {} },
    location: { replace(url) { assert.fail("Unexpected redirect: " + url); } },
    finale: { open(cells) { openedFinales.push(cells); }, setNext() {} },
  });
  const run = file => vm.runInContext(readFileSync(join(__dirname, "..", file), "utf8"), context, { filename: file });
  run("content.js");
  run("temporary-content.js");
  run("progress.js");
  vm.runInContext('progress.set("digits", ENVELOPE.code)', context);
  run("puzzle.js");
  const answers = vm.runInContext("PUZZLE_ORDER.map(id => ({ id, answer: MEMORIES[id][2] }))", context);
  const entries = document.querySelector("#puzzle-grid").children.filter(el => el.className === "puzzle-row");
  const rows = Array.from(answers, ({ id, answer }, index) => ({
    id, answer, label: entries[index].children[0], cells: entries[index].children[1].children,
  }));
  return {
    rows, document, store, openedFinales,
    submit() { document.querySelector("#puzzle-form").emit("submit"); },
    attempts() { return JSON.parse(vm.runInContext('progress.get("grid-hint-attempts-v1") || "{}"', context)); },
  };
}

function fill(row, text) {
  row.cells.forEach((cell, index) => { if (!cell.readOnly) cell.value = text[index] ?? ""; });
}
function paste(row, text, index = 0) {
  row.cells[index].emit("paste", { clipboardData: { getData: () => text } });
}
function hints(row) { return row.cells.filter(cell => cell.readOnly); }
function word(row) { return row.cells.map(cell => cell.value).join(""); }
function submitTimes(page, times) { for (let i = 0; i < times; i++) page.submit(); }

test("fewer than three letters do not count; the third eligible error reveals one letter", () => {
  const page = openPuzzle();
  const [row, untouched] = page.rows;
  for (const draft of ["", "Z", "ZZ"]) {
    fill(row, draft);
    submitTimes(page, 4);
    assert.equal(page.attempts()[row.id], 0);
  }
  fill(row, "ZZZ");
  submitTimes(page, 2);
  assert.equal(hints(row).length, 0);
  page.submit();
  assert.equal(hints(row).length, 1);
  assert.equal(row.cells[0].value, row.answer[0]);
  assert.ok(row.cells[0].classList.contains("hint-cell"));
  assert.match(row.cells[0].getAttribute("aria-label"), /提示字母/);
  assert.equal(page.attempts()[untouched.id], 0);
});

test("errors accumulate separately and correct answers do not count or reset prior errors", () => {
  const page = openPuzzle();
  const [first, second, correct] = page.rows;
  fill(first, "ZZZ");
  fill(second, "ZZ");
  fill(correct, correct.answer);
  submitTimes(page, 2);
  fill(first, first.answer);
  fill(second, "ZZZ");
  page.submit();
  assert.equal(page.attempts()[first.id], 2);
  assert.equal(page.attempts()[second.id], 1);
  assert.equal(page.attempts()[correct.id], 0);
  fill(first, "ZZZ");
  submitTimes(page, 3);
  assert.equal(hints(first).length, 1);
  assert.equal(hints(second).length, 1);
  assert.equal(page.attempts()[first.id], 5);
  page.submit();
  assert.equal(hints(first).length, 2);
  assert.equal(hints(second).length, 1);
  assert.equal(word(first).slice(0, 2), first.answer.slice(0, 2));
});

test("all eight clues reveal successive letters at 3, 6, and 9 wrong checks", () => {
  const page = openPuzzle();
  for (const row of page.rows) fill(row, "Z".repeat(row.answer.length));
  for (let i = 1; i <= 9; i++) {
    page.submit();
    for (const row of page.rows) {
      assert.equal(hints(row).length, Math.floor(i / 3));
      assert.equal(word(row).slice(0, Math.floor(i / 3)), row.answer.slice(0, Math.floor(i / 3)));
    }
  }
});

test("the three-letter threshold still applies after hints and ignores nonletters", () => {
  const page = openPuzzle();
  const row = page.rows[0];
  paste(row, "12 ! Z-Z");
  submitTimes(page, 3);
  assert.equal(page.attempts()[row.id], 0);
  paste(row, "ZZZ");
  submitTimes(page, 3);
  fill(row, "");
  submitTimes(page, 3);
  assert.equal(page.attempts()[row.id], 3);
  paste(row, "ZZ", 1);
  page.submit();
  assert.equal(page.attempts()[row.id], 4);
});

test("refresh restores partial error counts, saved drafts and locked hints", () => {
  let page = openPuzzle();
  fill(page.rows[0], "ZZZ");
  submitTimes(page, 2);
  page = openPuzzle(page.store);
  assert.equal(word(page.rows[0]), "ZZZ");
  page.submit();
  assert.equal(hints(page.rows[0]).length, 1);
  page = openPuzzle(page.store);
  assert.equal(hints(page.rows[0]).length, 1);
  assert.equal(page.rows[0].cells[0].value, page.rows[0].answer[0]);
  submitTimes(page, 3);
  assert.equal(hints(page.rows[0]).length, 2);
});

test("paste, typing, backspace and number-button focus preserve locked letters", () => {
  const page = openPuzzle();
  const row = page.rows[0];
  fill(row, "ZZZ");
  submitTimes(page, 6);
  assert.equal(hints(row).length, 2);
  paste(row, "Z".repeat(row.answer.length), 1);
  assert.equal(word(row).slice(0, 2), row.answer.slice(0, 2));
  fill(row, "");
  row.label.onclick();
  assert.equal(page.document.activeElement, row.cells[2]);
  row.cells[2].emit("keydown", { key: "Backspace" });
  assert.equal(word(row), row.answer.slice(0, 2));
  paste(row, row.answer.slice(2), 0);
  assert.equal(word(row), row.answer);
  paste(row, row.answer.toLowerCase(), 3);
  assert.equal(word(row), row.answer);
  row.cells[2].emit("input", { data: "x", isComposing: false });
  assert.equal(row.cells[2].value, "X");
  assert.equal(word(row).slice(0, 2), row.answer.slice(0, 2));
  row.cells[3].value = "";
  row.cells[3].emit("keydown", { key: "Backspace" });
  assert.equal(row.cells[2].value, "");
  assert.equal(page.document.activeElement, row.cells[2]);
});

test("fully revealed clues stop counting; solving still opens the finale only on submission", () => {
  let page = openPuzzle();
  for (const row of page.rows) fill(row, "Z".repeat(row.answer.length));
  submitTimes(page, Math.max(...page.rows.map(row => row.answer.length)) * 3);
  assert.ok(page.rows.every(row => word(row) === row.answer));
  assert.equal(page.openedFinales.length, 1);
  const before = page.attempts();
  page = openPuzzle(page.store);
  assert.equal(page.openedFinales.length, 0);
  page.submit();
  assert.equal(page.openedFinales.length, 1);
  assert.deepEqual(page.attempts(), before);
});

test("hints work with blocked browser storage and preserve the legacy clue-05 draft", () => {
  const page = openPuzzle(new Map(), { blockedStorage: true });
  fill(page.rows[0], "ZZZ");
  submitTimes(page, 3);
  assert.equal(hints(page.rows[0]).length, 1);
  const key = "missing-christmas-story-v1:";
  const store = new Map([[key + "grid-v4", JSON.stringify({ 7: "MARRIAGE" })]]);
  const restored = openPuzzle(store);
  const marriage = restored.rows.find(row => row.id === 5);
  assert.equal(word(marriage), marriage.answer);
  assert.equal(hints(marriage).length, 0);
});

test("05 accepts marriage in eight cells and upgrades seven-cell drafts", () => {
  const row = openPuzzle().rows.find(row => row.id === 5);
  assert.equal(row.cells.length, 8);
  paste(row, "marriage");
  assert.equal(word(row), "MARRIAGE");
  assert.equal(row.answer, word(row));
  for (const [saved, expected] of [["MARRIGE", "MARRIAGE"], ["MAR__GE", "MAR___GE"]]) {
    const store = new Map([["missing-christmas-story-v1:grid-v4", JSON.stringify({ 7: saved })]]);
    const restored = openPuzzle(store).rows.find(row => row.id === 5);
    assert.equal(restored.cells.map(cell => cell.value || "_").join(""), expected);
  }
});

test("malformed stored error counts cannot reveal arbitrary letters or crash the page", () => {
  const key = "missing-christmas-story-v1:grid-hint-attempts-v1";
  for (const value of ["{broken", "null", '"text"', '{"2":-6,"1":1.5,"4":"9"}']) {
    const page = openPuzzle(new Map([[key, value]]));
    assert.ok(page.rows.every(row => hints(row).length === 0));
  }
});
