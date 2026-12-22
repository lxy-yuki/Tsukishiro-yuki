const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const root=path.join(__dirname,"..");

function endingPage({reduced=false}={}) {
  const effects=[], elements=new Map();
  class Element {
    constructor() {this.children=[];this.dataset={};this.listeners={};this.attributes={};this.hidden=false;this.inert=false;this.classes=new Set();this.classList={add:x=>this.classes.add(x),remove:x=>this.classes.delete(x)};}
    set textContent(value) {this.children=[String(value)];}
    get textContent() {return this.children.map(c=>typeof c==="string"?c:c.textContent).join("");}
    replaceChildren(...children) {this.children=children;}
    setAttribute(name,value) {this.attributes[name]=value;}
    querySelector(selector) {return element(selector);}
    getBoundingClientRect() {return {left:200,top:200,width:400,height:50};}
    addEventListener(name,fn) {(this.listeners[name]??=[]).push(fn);}
    emit(name,props={}) {for(const fn of this.listeners[name]??[]) fn({target:this,preventDefault(){},...props});}
    closest() {return null;}
    focus() {}
    animate(frames,options) {const effect={frames,options,onfinish:null,cancel(){this.cancelled=true;},finish(){this.onfinish?.();}};effects.push(effect);return effect;}
    showModal() {this.open=true;}
    close() {this.open=false;this.emit("close");}
  }
  function element(selector) {if(!elements.has(selector))elements.set(selector,new Element());return elements.get(selector);}
  const dialog=element("#finale"),wish=element(".wish");
  let stopped=0;
  const context=vm.createContext({
    document:{querySelector:element,createElement:()=>new Element(),addEventListener(){}},
    window:{addEventListener(){}},FORUM_DISCUSSION_URL:"discussion.html",effectsEnabled:false,
    matchMedia:()=>({matches:reduced}),innerWidth:1000,innerHeight:800,
    getComputedStyle:()=>({color:"#233f31"}),stopMusicForFinale(){stopped++;},
  });
  vm.runInContext(fs.readFileSync(path.join(root,"finale.js"),"utf8"),context);
  const sources=["Give me",..."HOUHUIYA","o"].map(text=>{const node=new Element();node.textContent=text;node.value=text;return node;});
  context.sources=sources;
  return {dialog,wish,effects,element,sources,context,
    open(){vm.runInContext("finale.open(sources)",context);},
    skip(){element("#replay-finale").onclick();},
    click(target=element(".wish-stage")){dialog.emit("click",{target});},
    finishIntro(){effects.findLast(effect=>effect.onfinish)?.finish();},
    stopped:()=>stopped,
  };
}

test("the longer opening ends on pinyin and never automatically reveals the card",()=>{
  const page=endingPage();page.open();
  assert.equal(page.dialog.dataset.stage,"intro");
  page.click();assert.equal(page.dialog.dataset.stage,"intro");
  const end=page.effects.findLast(effect=>effect.onfinish);
  assert.equal(end.options.delay+end.options.duration,4850);
  page.finishIntro();
  assert.equal(page.dialog.dataset.stage,"pinyin");
  assert.equal(page.wish.textContent,"Give Mehouhuiyao");
  assert.equal(page.element(".card-stage").hidden,true);
  assert.equal(page.element(".wish-stage").inert,false);
});

test("two separate clicks change only the phrase, then fade it before showing body-only card",()=>{
  const page=endingPage();page.open();page.skip();
  page.click();
  assert.equal(page.dialog.dataset.stage,"chinese");
  assert.equal(page.wish.textContent,"Give Me后悔药");
  assert.equal(page.element(".card-stage").hidden,true);
  page.click();
  assert.equal(page.dialog.dataset.stage,"fading");
  assert.equal(page.element(".card-stage").hidden,true);
  page.click();assert.equal(page.dialog.dataset.stage,"fading");
  page.effects.findLast(effect=>effect.onfinish)?.finish();
  assert.equal(page.dialog.dataset.stage,"card");
  assert.equal(page.element(".wish-stage").hidden,true);
  assert.equal(page.element(".card-stage").hidden,false);
  vm.runInContext('finale.setNext("还需解开物品谜题")',page.context);
  assert.equal(page.element("#finale-next").href,"present.html");
  assert.equal(page.element("#finale-next span").textContent,"返回礼物箱");
  const html=fs.readFileSync(path.join(root,"puzzle.html"),"utf8");
  assert.ok(!html.includes('id="finale-answer"'));
  assert.ok(html.includes('class="pen-stroke"'));
  assert.ok(html.includes("M8 23Q126 5 325 12"));
});

test("reduced motion still requires both clicks, and keyboard users can advance",()=>{
  const page=endingPage({reduced:true});page.open();
  assert.equal(page.dialog.dataset.stage,"pinyin");
  page.dialog.emit("keydown",{target:page.element(".wish-stage"),key:"Enter"});
  assert.equal(page.dialog.dataset.stage,"chinese");
  page.dialog.emit("keydown",{target:page.element(".wish-stage"),key:" "});
  assert.equal(page.dialog.dataset.stage,"card");
});

test("replay and close cancel pending transitions; controls do not count as scene clicks",()=>{
  const page=endingPage();page.open();page.skip();
  const tool={closest:()=>({})};page.click(tool);
  assert.equal(page.dialog.dataset.stage,"pinyin");
  page.click();page.click();
  const stale=page.effects.findLast(effect=>effect.onfinish);
  page.skip();assert.equal(page.dialog.dataset.stage,"intro");
  stale.finish();assert.equal(page.dialog.dataset.stage,"intro");
  page.skip();assert.equal(page.wish.textContent,"Give Mehouhuiyao");
  page.element("#close-finale").onclick();
  assert.equal(page.dialog.open,false);
  assert.equal(page.dialog.dataset.stage,"closed");
  page.open();page.open();assert.equal(page.stopped(),2);
});
