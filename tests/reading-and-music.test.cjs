const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.join(__dirname, "..");
const run = (context, file) => vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), context, { filename: file });
class Element {
  constructor(tag = "div") { this.tag = tag; this.children = []; this.attributes = {}; this.listeners = {}; this.value = ""; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  set textContent(value) { this.children = [String(value)]; }
  get textContent() { return this.children.map(child => typeof child === "string" ? child : child.textContent).join(""); }
  setAttribute(name, value) { this.attributes[name] = value; }
  contains(value) { return value === this; }
  addEventListener(name, handler) { (this.listeners[name] ??= []).push(handler); }
  emit(name, props = {}) { for (const handler of this.listeners[name] ?? []) handler({ target: this, ...props }); }
  find(tag) { return this.children.flatMap(child => typeof child === "string" ? [] : [ ...(child.tag === tag ? [child] : []), ...child.find(tag) ]); }
}
function copyPage() {
  const context = vm.createContext({ document: {
    createElement: tag => new Element(tag), createTextNode: text => String(text),
  } });
  for (const file of ["content.js", "temporary-content.js", "copy-format-data.js", "copy-format.js"]) run(context, file);
  return context;
}

test("every workbook italic run survives rendering and all search codes match the sheet", () => {
  const context = copyPage();
  const records = vm.runInContext("WORKBOOK_ITALICS", context);
  const source = vm.runInContext("[...GIFTS.map(g=>g.description),...SEARCH_ENTRIES.map(e=>e.reply)]", context);
  for (const cell of records) for (const chunk of cell.text) {
    const text = source.find(value => value.includes(chunk));
    assert.ok(text, cell.sheet + "!" + cell.cell);
    const target = new Element();
    context.target = target; context.text = text;
    vm.runInContext("CopyText.inline(target,text)", context);
    assert.equal(target.textContent, text.replace(/⬛/g, "□"));
    assert.ok(target.find("em").some(em => em.textContent === chunk.replace(/⬛/g, "□")));
  }
  assert.equal(vm.runInContext("JSON.stringify(WORKBOOK_SEARCH_CODES)", context), vm.runInContext("JSON.stringify(SEARCH_ENTRIES.map(e=>e.code))", context));
});

test("all nine memories get separate sections and retain their text and headings", () => {
  const context = copyPage();
  const memories = vm.runInContext("Object.values(MEMORIES).map(value=>value[0])", context);
  for (const text of memories) {
    const target = new Element(); context.target = target; context.text = text;
    vm.runInContext("CopyText.memory(target,text)", context);
    assert.equal(target.textContent, text.split(/\r?\n/).filter(line=>line.trim()).join("").replace(/⬛/g,"□"));
    assert.ok(target.children.every(section=>section.className.startsWith("memory-section ")));
    for (const section of target.children) {
      assert.equal(section.children[0].tag,"h3");
      assert.equal(section.className.includes("memory-narrative"),section.children[0].textContent === "我的回忆：");
    }
  }
});

test("gift-description paragraphs keep every line, hollow mask and italic quotation", () => {
  const context = copyPage();
  const descriptions = vm.runInContext("GIFTS.map(g=>g.description)", context);
  const emphasis = vm.runInContext('WORKBOOK_ITALICS.filter(cell=>cell.sheet==="物品介绍与一级谜题").flatMap(cell=>cell.text)', context);
  for (const text of descriptions) {
    const target = new Element(); context.target = target; context.text = text;
    vm.runInContext("CopyText.paragraphs(target,text)", context);
    assert.equal(target.textContent, text.split(/\r?\n/).filter(line=>line.trim()).join("").replace(/⬛/g,"□"));
    assert.ok(target.children.every(child=>child.tag === "p"));
    const renderedEmphasis = target.find("em").map(em=>em.textContent).join("");
    for (const chunk of emphasis) if (text.includes(chunk)) {
      assert.ok(renderedEmphasis.includes(chunk.replace(/\r?\n/g,"").replace(/⬛/g,"□")));
    }
  }
});

test("chat paragraphs preserve emphasis and untrusted markup remains plain text", () => {
  const context = copyPage(), target = new Element();
  context.target = target;
  vm.runInContext('CopyText.paragraphs(target,"<img src=x onerror=alert(1)>⬛⬛梨\\n\\n第二段")', context);
  assert.equal(target.children.length,2);
  assert.equal(target.children[0].textContent,"<img src=x onerror=alert(1)>□□梨");
  assert.equal(target.find("img").length,0);
});

test("the Christmas greeting keeps its text reply and uses the supplied photo1 for the image reply", () => {
  const context = copyPage();
  run(context,"search.js");
  const reply = vm.runInContext('lookup("圣诞快乐")',context);
  assert.equal(reply.code,"*");
  assert.equal(reply.reply,"哦，谢谢！！我们收到了！圣诞快乐！");
  assert.equal(reply.photo,"image/photo1.jpg");
  assert.ok(fs.existsSync(path.join(root,reply.photo)));
});

const flush = async () => { await Promise.resolve(); await Promise.resolve(); };
function musicWorld() {
  const store = new Map(), channels = [];
  class Channel {
    constructor() { channels.push(this); }
    postMessage(data) { for (const other of channels) if (other !== this) other.onmessage?.({ data }); }
  }
  function page({ ready = true, blocked = false } = {}) {
    const audio = new Element("audio"), button = new Element("button");
    Object.assign(audio, { currentTime:0, duration:120, readyState:ready ? 1 : 0, paused:true, blocked });
    audio.pause = () => { audio.paused = true; };
    audio.play = async () => {
      if (audio.blocked) throw Object.assign(new Error("autoplay"),{name:"NotAllowedError"});
      if (!audio.readyState) { audio.readyState=1; audio.emit("loadedmetadata"); }
      audio.paused = false;
    };
    const document = new Element(); document.hidden = false;
    document.querySelector = selector => selector === "#christmas-music" ? audio : button;
    const window = new Element();
    window.localStorage = window.sessionStorage = { getItem:key=>store.get(key)??null, setItem:(key,value)=>store.set(key,value) };
    class Clock extends Date { static now() { return 100000; } }
    const context = vm.createContext({ document, window, BroadcastChannel:Channel, Date:Clock });
    run(context,"music-state.js"); run(context,"music.js");
    return { audio, button, document, window, context,
      state:()=>JSON.parse(vm.runInContext("JSON.stringify(MusicState.read())",context)),
      hide() { document.hidden=true; document.emit("visibilitychange"); },
      show() { document.hidden=false; document.emit("visibilitychange"); },
    };
  }
  return { page, store };
}

test("music resumes across navigation and mute/unmute preserves the shared cursor", async () => {
  const world = musicWorld(), first = world.page(); await flush();
  assert.equal(first.audio.paused,false);
  first.audio.currentTime=42.5; first.hide();
  const second=world.page({ready:false}); await flush();
  assert.equal(second.audio.currentTime,42.5);
  second.audio.currentTime=66; second.button.emit("click");
  assert.equal(second.audio.paused,true);
  assert.equal(second.state().enabled,false);
  const third=world.page(); await flush();
  assert.equal(third.audio.paused,true);
  third.button.emit("click"); await flush();
  assert.equal(third.audio.currentTime,66);
  assert.equal(third.audio.paused,false);
  assert.equal(third.state().effects,true);
});

test("the newest playing tab takes over and an older tab cannot overwrite its position", async () => {
  const world=musicWorld(), first=world.page(); await flush();
  first.audio.currentTime=25; first.audio.emit("timeupdate");
  const second=world.page(); await flush();
  assert.equal(second.audio.currentTime,25);
  assert.equal(first.audio.paused,true);
  second.audio.currentTime=40; second.audio.emit("timeupdate");
  first.window.emit("pagehide");
  assert.equal(second.state().position,40);
});

test("starting from the forum enables music; an autoplay block keeps the preference and retries on a gesture", async () => {
  const world=musicWorld(), first=world.page(); await flush();
  first.audio.currentTime=30; first.button.emit("click");
  vm.runInContext("MusicState.start()",first.context);
  const fresh=world.page({blocked:true}); await flush();
  assert.equal(fresh.state().enabled,true);
  assert.equal(fresh.state().position,0);
  assert.equal(fresh.button.attributes["aria-pressed"],"true");
  fresh.audio.blocked=false;
  fresh.document.emit("click",{target:new Element()}); await flush();
  assert.equal(fresh.audio.paused,false);
});

test("the finale pauses the shared track without rewinding or muting its chimes", async () => {
  const world=musicWorld(), page=world.page(); await flush();
  page.audio.currentTime=71;
  vm.runInContext("stopMusicForFinale()",page.context);
  assert.equal(page.state().position,71);
  assert.equal(page.state().enabled,false);
  assert.equal(page.state().effects,true);
  const next=world.page(); await flush();
  assert.equal(next.audio.paused,true);
});
