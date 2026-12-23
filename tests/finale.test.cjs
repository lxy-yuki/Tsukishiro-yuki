const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const root=path.join(__dirname,"..");

function endingPage({reduced=false,sound=false}={}) {
  const effects=[], elements=new Map();
  const tones=[], gains=[];
  class AudioContext {
    constructor(){this.currentTime=10;this.state="running";this.destination={};}
    createGain(){const node={peak:0,events:[],gain:{setValueAtTime(value,time){node.events.push({type:"set",value,time});},linearRampToValueAtTime(value,time){node.peak=value;node.events.push({type:"ramp",value,time});},exponentialRampToValueAtTime(){}},connect(other){return other;},disconnect(){this.disconnected=true;}};gains.push(node);return node;}
    createOscillator(){const tone={frequency:{value:0},connect(other){return other;},start(time){this.startAt=time;},stop(time){this.stopAt=time;}};tones.push(tone);return tone;}
  }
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
    animate(frames,options) {const effect={target:this,frames,options,onfinish:null,cancel(){this.cancelled=true;},finish(){this.onfinish?.();}};effects.push(effect);return effect;}
    showModal() {this.open=true;}
    close() {this.open=false;this.emit("close");}
  }
  function element(selector) {if(!elements.has(selector))elements.set(selector,new Element());return elements.get(selector);}
  const dialog=element("#finale"),wish=element(".wish");
  const prefix=element(".wish-prefix"),pinyin=element(".wish-pinyin"),hanzi=element(".wish-hanzi");
  prefix.textContent="Give Me";
  element(".wish-ending").replaceChildren(pinyin,hanzi);
  wish.replaceChildren(prefix,element(".wish-ending"));
  let stopped=0;
  const context=vm.createContext({
    document:{querySelector:element,createElement:()=>new Element(),addEventListener(){}},
    window:{addEventListener(){},AudioContext:sound?AudioContext:undefined},AudioContext,
    FORUM_DISCUSSION_URL:"discussion.html",effectsEnabled:sound,
    matchMedia:()=>({matches:reduced}),innerWidth:1000,innerHeight:800,
    getComputedStyle:()=>({color:"#233f31"}),stopMusicForFinale(){stopped++;},
  });
  vm.runInContext(fs.readFileSync(path.join(root,"finale.js"),"utf8"),context);
  const sources=["Give me",..."HOUHUIYA","o"].map(text=>{const node=new Element();node.textContent=text;node.value=text;return node;});
  context.sources=sources;
  return {dialog,wish,prefix,pinyin,hanzi,effects,element,sources,context,tones,gains,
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
  assert.equal(page.effects[0].options.duration,2560);
  assert.equal(end.options.delay+end.options.duration,4850);
  page.finishIntro();
  assert.equal(page.dialog.dataset.stage,"pinyin");
  assert.equal(page.wish.textContent,"Give Mehouhuiyao");
  assert.equal(page.element(".card-stage").hidden,true);
  assert.equal(page.element(".wish-stage").inert,false);
});

test("the original chime notes and tails survive the pinyin pause, including reduced motion",()=>{
  const notes=[...[74,78,81,86,85,81,78,76].map((midi,i)=>[.105*i,midi,.032]),[1.02,81,.045],[2.08,86,.05],[2.65,69,.035],[2.86,74,.04],[3.07,78,.04],[3.5,81,.035]];
  for(const reduced of [false,true]) {
    const page=endingPage({sound:true,reduced});page.open();
    if(!reduced)page.skip();
    assert.equal(page.dialog.dataset.stage,"pinyin");
    assert.equal(page.tones.length,28);
    let index=0;
    for(const [delay,midi,volume] of notes) for(const [ratio,level,duration] of [[1,volume,1.55],[2.01,volume*.2,.42]]) {
      const tone=page.tones[index];
      assert.ok(Math.abs(tone.frequency.value-440*2**((midi-69)/12)*ratio)<1e-8);
      assert.equal(tone.startAt,10+delay);
      assert.equal(tone.stopAt,10+delay+duration);
      assert.equal(page.gains[index+1].peak,level);
      index++;
    }
    assert.equal(page.gains[0].disconnected,undefined);
    page.click();assert.equal(page.gains[0].disconnected,undefined);
    page.element("#close-finale").onclick();assert.equal(page.gains[0].disconnected,true);
  }
});

test("two separate clicks change only the phrase, then fade it before showing body-only card",()=>{
  const page=endingPage();page.open();page.skip();
  page.click();
  assert.equal(page.dialog.dataset.stage,"translating");
  assert.equal(page.effects.at(-1).options.duration,700);
  assert.equal(page.effects.at(-2).options.duration,700);
  assert.equal(page.effects.at(-1).target,page.hanzi);
  assert.equal(page.effects.at(-2).target,page.pinyin);
  assert.equal(page.wish.children[0],page.prefix);
  assert.equal(page.pinyin.textContent,"houhuiyao");
  page.click();assert.equal(page.dialog.dataset.stage,"translating");
  page.effects.findLast(effect=>effect.onfinish)?.finish();
  assert.equal(page.dialog.dataset.stage,"chinese");
  assert.equal(page.element(".wish-stage").attributes["aria-label"],"Give Me 后悔药");
  assert.equal(page.wish.children[0],page.prefix);
  assert.equal(page.pinyin.textContent,"houhuiyao");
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

test("the first translation click replays the original first-half audio and respects mute",()=>{
  for(const reduced of [false,true]) {
    const page=endingPage({sound:true,reduced});page.open();
    if(!reduced)page.skip();
    const original=page.tones.slice();
    assert.equal(original.length,28);
    page.click();
    const excerpt=page.tones.slice(28);
    assert.equal(excerpt.length,20);
    excerpt.forEach((tone,index)=>{
      assert.equal(tone.frequency.value,original[index].frequency.value);
      assert.equal(tone.startAt,original[index].startAt);
      assert.equal(tone.stopAt,Math.min(original[index].stopAt,12.525));
    });
    const mix=page.gains[29];
    assert.deepEqual(mix.events.at(-1),{type:"ramp",value:0,time:12.525});
    assert.equal(page.gains[0].disconnected,undefined);
    page.click();
    assert.equal(page.tones.length,48);
    page.element("#close-finale").onclick();
    assert.equal(mix.disconnected,true);
  }
  const muted=endingPage();muted.open();muted.skip();muted.click();
  assert.equal(muted.tones.length,0);
});

test("the hidden pinyin continues to reserve its width and replay cancels a pending translation",()=>{
  const page=endingPage();page.open();page.skip();
  const originalPrefix=page.wish.children[0], originalEnding=page.wish.children[1];
  page.click();
  const pending=page.effects.findLast(effect=>effect.onfinish);
  page.skip();pending.finish();
  assert.equal(page.dialog.dataset.stage,"intro");
  assert.equal(page.wish.children[0],originalPrefix);
  assert.equal(page.wish.children[1],originalEnding);
  assert.equal(page.pinyin.textContent,"houhuiyao");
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
