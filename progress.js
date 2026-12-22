// Separate from the old English sample puzzle. Keep each progress flag independent.
const progress = {
  key: "missing-christmas-story-v1:",
  get(name) {
    for (const storage of ["localStorage","sessionStorage"]) {
      try {
        const value = window[storage].getItem(this.key + name);
        if (value !== null) return value;
      } catch { /* A private browser can restrict storage. */ }
    }
    return this.cache[name] ?? "";
  },
  cache: {},
  set(name, value = "yes") {
    this.cache[name] = value;
    for (const storage of ["localStorage","sessionStorage"]) {
      try { window[storage].setItem(this.key + name, value); return; }
      catch { /* Continue with the next available store. */ }
    }
  },
  get opened() { return this.get("digits") === ENVELOPE.code; },
  get finished() { return this.opened && this.get("crossword-v4") === "yes" && GIFTS.every(g => g.id === 9 || this.solved(g.id)); },
  // Only the last four clues had placeholder answers in 1.0.
  giftKey(id) { return (Number(id) >= 6 ? "v2-gift-" : "gift-") + id; },
  solved(id) { return this.get(this.giftKey(id)) === "yes"; },
  solve(id) { this.set(this.giftKey(id)); }
};
const numberOf = id => String(id).padStart(2, "0");
const hintText = text => "（" + text + "）";
