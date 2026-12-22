const log = document.querySelector("#chat-log");
const form = document.querySelector("#chat-form");
const input = document.querySelector("#chat-input");
const send = document.querySelector("#chat-send");
const clearErrors = document.querySelector("#clear-errors");
const historyKey = "searches-v6";
const delay = 750;
let composing = false;
let timer;
let rows = [];

function messageNode(event) {
  const message = document.createElement("div");
  message.className = "chat-message " + event.style;
  if (event.photo) {
    const photo = new Image(1122, 1402);
    photo.className = "chat-polaroid";
    photo.alt = "两人一起吃饭、分享耳机的圣诞拍立得";
    photo.src = event.photo;
    message.append(photo);
  } else {
    const copy = document.createElement(event.style === "reply" ? "div" : "p");
    copy.className = "chat-copy";
    if (event.style === "reply") CopyText.paragraphs(copy, event.text);
    else copy.textContent = CopyText.display(event.text);
    message.append(copy);
  }
  if (event.code) {
    const code = document.createElement("small");
    code.className = "chat-reply-code";
    code.textContent = event.code;
    code.setAttribute("aria-label", "线索编号 " + event.code);
    message.append(code);
  }
  return message;
}

// Reconstruct the same interleaving for rapid searches, including delayed photos.
// A deleted query can never leave a pending reply behind.
function render(scrollToEnd = false) {
  clearTimeout(timer);
  const events = [];
  let hasErrors = false;
  for (const { id, at, query } of rows) {
    const entry = lookup(query);
    if (!entry) hasErrors = true;
    events.push({ at, key:id+"-q", style:"outgoing", text:query });
    events.push({ at:at+delay, key:id+"-a", style:"reply",
      text:entry?.reply ?? "未查询到相关信息，请尝试输入其他内容。", code:entry?.code });
    if (entry?.photo) events.push({ at:at+2*delay, key:id+"-p", style:"reply", photo:entry.photo, code:entry.code });
  }
  clearErrors.disabled = !hasErrors;
  const now = Date.now();
  const nearEnd = log.scrollHeight - log.clientHeight - log.scrollTop < 40;
  events.sort((a,b) => a.at - b.at);
  const visible = new Map();
  for (const event of events) {
    if (event.at > now) {
      timer = setTimeout(() => render(), event.at - now);
      break;
    }
    visible.set(event.key, event);
  }
  for (const [key, node] of nodes) {
    if (!visible.has(key)) { node.remove(); nodes.delete(key); }
  }
  let index = 0, added;
  for (const [key, event] of visible) {
    if (!nodes.has(key)) {
      added = messageNode(event);
      nodes.set(key, added);
      log.insertBefore(added, log.children[index] || null);
    }
    index++;
  }
  if (scrollToEnd) log.scrollTop = log.scrollHeight;
  else if (added && nearEnd) added.scrollIntoView({block:"nearest"});
}

const nodes = new Map();

// Only import searches the player previously saved in this browser offline.
function readHistory() {
  try {
    const saved = progress.get(historyKey) || localStorage.getItem("missing-christmas:searches-v6");
    const entries = JSON.parse(saved || "[]");
    if (Array.isArray(entries)) {
      return entries.filter(r => r && typeof r.query === "string" && Number.isFinite(r.at));
    }
  } catch { /* A browser may restrict storage or contain a damaged draft. */ }
  return [];
}

function restoreHistory() {
  const first = !rows.length;
  rows = readHistory();
  render(first);
}

function saveHistory(entries, scrollToEnd = false) {
  rows = entries;
  progress.set(historyKey, JSON.stringify(rows));
  render(scrollToEnd);
}

function syncSendButton() {
  send.disabled = !input.value.trim();
}
input.addEventListener("input",syncSendButton);
input.addEventListener("compositionstart",()=>{ composing=true; });
input.addEventListener("compositionend",()=>{ composing=false; });
form.addEventListener("submit", event => {
  event.preventDefault();
  if (composing || !input.value.trim()) return;
  const id = crypto.randomUUID?.() || Math.random().toString(36);
  saveHistory([...readHistory(), {id, at:Date.now(), query:input.value}], true);
  input.value = "";
  syncSendButton();
  input.focus();
});
clearErrors.addEventListener("click", () => {
  saveHistory(readHistory().filter(row => lookup(row.query)));
});
window.addEventListener("pageshow", () => { syncSendButton(); restoreHistory(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) restoreHistory(); });
window.addEventListener("storage", event => {
  if (event.key === progress.key + historyKey) restoreHistory();
});
