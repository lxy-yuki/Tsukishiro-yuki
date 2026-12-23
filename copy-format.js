// Preserve spreadsheet emphasis using DOM nodes, never injected HTML.
const CopyText = (() => {
  const display = text => String(text ?? "").replace(/⬛/g, "□");
  const phrases = [...new Set(WORKBOOK_ITALICS.flatMap(cell =>
    cell.text.flatMap(text => [text, ...text.split(/\r?\n/)])
  ).map(display).filter(Boolean))].sort((a, b) => b.length - a.length);
  function inline(target, value) {
    const text = display(value);
    target.replaceChildren();
    let position = 0;
    while (position < text.length) {
      let start = text.length, phrase;
      for (const candidate of phrases) {
        const index = text.indexOf(candidate, position);
        if (index !== -1 && (index < start || (index === start && candidate.length > (phrase?.length ?? 0)))) {
          start = index;
          phrase = candidate;
        }
      }
      if (start > position) target.append(document.createTextNode(text.slice(position, start)));
      if (!phrase) break;
      const emphasis = document.createElement("em");
      emphasis.textContent = phrase;
      target.append(emphasis);
      position = start + phrase.length;
    }
  }
  function paragraphs(target, text) {
    target.replaceChildren();
    for (const line of text.split(/\r?\n/).filter(line => line.trim())) {
      const paragraph = document.createElement("p");
      inline(paragraph, line);
      target.append(paragraph);
    }
  }
  function memory(target, text) {
    target.replaceChildren();
    let section;
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const heading = /^[^：:]{1,55}[：:]$/.test(line.trim());
      if (heading || !section) {
        section = document.createElement("section");
        section.className = "memory-section " + (!heading || line.trim() === "我的回忆："
          ? "memory-narrative" : "memory-dialogue");
        target.append(section);
      }
      const element = document.createElement(heading ? "h3" : "p");
      inline(element, line);
      section.append(element);
    }
  }
  return { display, inline, paragraphs, memory };
})();
