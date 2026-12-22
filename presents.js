const $ = selector => document.querySelector(selector);
const scene = $(".gift-scene");
const numbers = $("#gift-numbers");
const tooltip = $("#tooltip");
const help = $("#help-toggle");
const envelope = $("#envelope");
const wrong = $("#wrong");
const answer = $("#gift-answer");
const memory = $("#memory");
let current, preview;
let homeScroll = 0;
history.scrollRestoration = "manual";

$("#guide").textContent = GUIDE.text;
help.dataset.tip = GUIDE.help;
$(".puzzle-link").dataset.tip = GUIDE.puzzle;
help.addEventListener("click", () => {
  $("#guide").hidden = !$("#guide").hidden;
  help.setAttribute("aria-expanded", String(!$("#guide").hidden));
  hideTip();
});

function showTip(text, x, y) {
  tooltip.textContent = text;
  tooltip.hidden = false;
  const w = tooltip.offsetWidth;
  tooltip.style.left = Math.max(6,Math.min(x-w/2,innerWidth-w-6)) + "px";
  tooltip.style.top = (y < 53 ? y+21 : y-tooltip.offsetHeight-14) + "px";
}
function hideTip() { tooltip.hidden = true; }
function tipAbove(node, text) {
  const rect = node.getBoundingClientRect();
  showTip(text,rect.left+rect.width/2,rect.top);
}
for (const node of [help, $(".puzzle-link")]) {
  node.addEventListener("pointerenter", e => {
    if (e.pointerType !== "touch") tipAbove(node,node.dataset.tip);
  });
  node.addEventListener("pointerleave", hideTip);
  node.addEventListener("focus", () => {
    if (node.matches(":focus-visible")) tipAbove(node,node.dataset.tip);
  });
  node.addEventListener("blur", hideTip);
}
window.addEventListener("scroll",hideTip);
window.addEventListener("resize",hideTip);

// Hit areas stay fixed as the illustration moves to the front.
const scale = 1080 / 3840;
const front = document.createElement("div");
front.className = "gift-preview";
front.hidden = true;
scene.append(front);
function position(node,x,y,w) {
  node.style.left = (x*100/760)+"%";
  node.style.top = (y*100/600)+"%";
  if (w) node.style.width = (w*100/760)+"%";
}
function placeArt(node, art) {
  const [x,y,width] = art.view;
  position(node,x*scale-218,y*scale,width*scale);
}

function createGift(gift) {
  const {id,art} = gift;
  const layout = GIFT_ART[art];
  if (art) {
    const piece = document.createElement("a");
    piece.href = "#gift-"+id;
    piece.className = "gift-piece";
    piece.dataset.gift = id;
    piece.setAttribute("aria-hidden","true");
    piece.tabIndex = -1;
    piece.style.setProperty("--layer", layout.layer);
    placeArt(piece,layout);
    piece.append(giftArtwork(art,true));
    $("#gift-layers").append(piece);
  }
  const label = document.createElement("a");
  label.href = "#gift-"+id;
  label.className = "gift-number";
  label.dataset.gift = id;
  label.textContent = numberOf(id);
  label.setAttribute("aria-label", numberOf(id)+" 号，"+gift.name);
  position(label,...layout.badge);
  numbers.append(label);
}
for (const g of GIFTS) if (g.art) createGift(g);
function refreshProgress() {
  if (progress.finished && !numbers.querySelector('[data-gift="9"]')) createGift(GIFTS.find(g=>g.id===9));
  for (const n of numbers.children) n.classList.toggle("solved",progress.solved(n.dataset.gift));
}
function highlight(id) {
  if (preview === id) return;
  preview = id;
  const gift = GIFTS.find(g=>g.id===id);
  scene.toggleAttribute("data-preview",!!gift);
  scene.classList.toggle("box-preview",id===9);
  front.hidden = !gift;
  for (const n of numbers.children) n.classList.toggle("is-previewed",Number(n.dataset.gift)===id);
  if (!gift) { hideTip(); return; }
  const layout = GIFT_ART[gift.art];
  placeArt(front,layout);
  front.replaceChildren(giftArtwork(gift.art));
  front.style.setProperty("--zoom",layout.zoom);
}
scene.addEventListener("pointermove", e => {
  if (e.pointerType==="touch") return;
  if (e.target.closest(".puzzle-link")) {
    highlight();
    tipAbove($(".puzzle-link"),GUIDE.puzzle);
    return;
  }
  // The browser resolves overlapping SVG paths in their original stacking order.
  // The enlarged preview has pointer-events: none and never changes the hit target.
  const hit = e.target.closest("a[data-gift]");
  highlight(hit ? Number(hit.dataset.gift) : undefined);
  if (hit) showTip(GUIDE.gift,e.clientX,e.clientY);
  else hideTip();
});
scene.addEventListener("pointerleave", () => {highlight();hideTip();});
numbers.addEventListener("focusin", e => {
  if(e.target.matches(":focus-visible")) {
    highlight(Number(e.target.dataset.gift));
    tipAbove(e.target,GUIDE.gift);
  }
});
numbers.addEventListener("focusout",()=>highlight());

function render() {
  refreshProgress();
  let match=/^#(gift|memory)-([1-9])$/.exec(location.hash);
  let gift=match && GIFTS.find(g=>g.id===Number(match[2]));
  if (gift?.id===9 && !progress.finished) {
    history.replaceState(null,"",location.href.split("#")[0]);
    gift=null;
  }
  const reading=gift && match[1]==="memory" && progress.solved(gift.id);
  const previous=current;
  current=gift;
  highlight(); hideTip();
  $(".gift-scene").hidden=$(".present-intro").hidden=Boolean(gift);
  $("#gift-detail").hidden=!gift || reading;
  memory.hidden=!reading;
  $(".present-stage").classList.toggle("show-detail",!!gift);
  document.body.classList.toggle("detail-page",!!gift);
  if (!gift) {
    if (previous) numbers.querySelector('[data-gift="'+previous.id+'"]')?.focus({preventScroll:true});
    highlight();
    window.scrollTo(0,homeScroll);
    return;
  }
  const id=gift.id;
  window.scrollTo(0,0);
  if (reading) {
    const [story,clue]=MEMORIES[id];
    $("#memory-title").textContent=gift.name;
    $("#memory-number").textContent="回忆  /  "+numberOf(id);
    CopyText.memory($("#memory-copy"),story);
    $("#memory-hint").hidden=!clue;
    $("#memory-hint").textContent=clue ? hintText("字谜 "+numberOf(id)+" · "+clue) : "";
    $("#memory-title").focus({preventScroll:true});
    return;
  }
  $("#gift-detail").dataset.gift=id;
  $("#detail-image").replaceChildren(giftArtwork(gift.art));
  $("#detail-return").setAttribute("aria-label",gift.name+"，点击返回礼物箱");
  $("#detail-title").textContent=gift.name;
  $("#detail-number").textContent="物品  /  "+numberOf(id);
  CopyText.paragraphs($("#detail-description"),gift.description);
  $("#detail-description").scrollTop=0;
  setExpanded(false);
  $("#riddle-title").textContent="谜题"+numberOf(id);
  $("#detail-hint").textContent=hintText(gift.hint);
  $("#read-memory").hidden=!progress.solved(id);
  answer.value="";
  $("#detail-title").focus({preventScroll:true});
}
const expand = $("#expand-copy");
const description = $("#detail-description");
function setExpanded(open) {
  description.classList.toggle("full-copy",open);
  expand.setAttribute("aria-expanded",String(open));
  expand.textContent=open ? "收起全文" : "展开全文";
  expand.hidden=!open && description.scrollHeight<=description.clientHeight+1;
}
expand.onclick=()=>setExpanded(expand.getAttribute("aria-expanded")!=="true");
window.addEventListener("resize",()=>{
  if (!$("#gift-detail").hidden) setExpanded(expand.getAttribute("aria-expanded")==="true");
});
function navigate(hash) {
  history.pushState({story:true},"",hash);
  render();
}
function goHome() {
  if (history.state?.story) history.back();
  else {
    history.replaceState(null,"",location.href.split("#")[0]);
    render();
  }
}
function readMemory() {
  history.replaceState(history.state,"","#memory-"+current.id);
  render();
}
function backToDetail() {
  history.replaceState(history.state,"","#gift-"+current.id);
  render();
}
scene.addEventListener("click",e=>{
  const link=e.target.closest("a[data-gift]");
  if(!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  homeScroll=window.scrollY;
  navigate(link.hash);
});
$("#detail-return").onclick=$("#go-home").onclick=$("#memory-home").onclick=goHome;
$("#memory-back").onclick=backToDetail;
$("#read-memory").onclick=readMemory;
$("#gift-form").addEventListener("submit",e=>{
  e.preventDefault();
  const puzzle=current;
  const value=answer.value.normalize("NFKC").trim();
  if ([puzzle.answer,...(puzzle.alternatives || [])].includes(value)) {
    progress.solve(current.id);
    readMemory();
  } else wrong.showModal();
});
wrong.addEventListener("close",()=>{answer.focus();answer.select();});
document.addEventListener("keydown",e=>{
  if(e.key!=="Escape" || e.repeat || document.querySelector("dialog[open]")) return;
  if (!memory.hidden) backToDetail();
  else if (current) goHome();
  else if (!$("#guide").hidden) help.click();
});
window.addEventListener("popstate",render);
window.addEventListener("hashchange",render);
window.addEventListener("pageshow",refreshProgress);
window.addEventListener("storage",refreshProgress);
window.addEventListener("focus",refreshProgress);
render();

$("#code-title").textContent=ENVELOPE.title;
$("#code-hint").textContent=hintText(ENVELOPE.hint);
const digits = [];
const nextEmpty=start=>digits.slice(start).find(c=>!c.readOnly && !c.value)
  || digits.find(c=>!c.readOnly && !c.value) || digits.find(c=>!c.readOnly);
function lock(cell,index) {
  cell.readOnly=true;
  cell.tabIndex=-1;
  cell.setAttribute("aria-label","第 "+(index+1)+" 位，已锁定");
}
function enterDigits(index,raw) {
  const incoming=raw.normalize("NFKC").replace(/\D/g,"");
  const all=incoming.length===digits.length;
  if (!incoming && !digits[index].readOnly) digits[index].value="";
  let i=all ? 0 : index;
  for(const digit of incoming) {
    if (!all) while(digits[i]?.readOnly) i++;
    if (!digits[i]) break;
    if (!digits[i].readOnly) {
      digits[i].value=digit;
      if (digit===ENVELOPE.code[i]) lock(digits[i],i);
    }
    i++;
  }
  const code=digits.map(c=>c.readOnly ? c.value : "_").join("");
  progress.set("digits",code);
  if (code===ENVELOPE.code) {
    location.assign("puzzle.html");
  } else if (incoming) nextEmpty(i)?.focus();
}
for(let i=0;i<ENVELOPE.code.length;i++) {
  const cell=document.createElement("input");
  cell.type="text";
  cell.inputMode="numeric";
  cell.autocomplete="off";
  cell.setAttribute("aria-label","第 "+(i+1)+" 位数字");
  cell.addEventListener("focus",()=>cell.select());
  cell.addEventListener("input",e=>{
    if (cell.readOnly) { cell.value=ENVELOPE.code[i]; return; }
    if (!e.isComposing) enterDigits(i,e.data ?? cell.value);
  });
  cell.addEventListener("paste",e=>{
    e.preventDefault();
    enterDigits(i,e.clipboardData.getData("text"));
  });
  cell.addEventListener("keydown",e=>{
    if(e.key==="Backspace" && (!cell.value || cell.readOnly)){
      const previous=digits.slice(0,i).reverse().find(c=>!c.readOnly);
      if(previous){e.preventDefault();previous.value="";previous.focus();}
    }
    const dir={ArrowRight:1,ArrowLeft:-1}[e.key];
    if(dir){
      e.preventDefault();
      let j=i+dir;
      while(digits[j]?.readOnly) j+=dir;
      digits[j]?.focus();
    }
  });
  digits.push(cell);
  $(".digits").append(cell);
}
function openEnvelope(){
  hideTip();highlight();
  if(progress.opened) { location.assign("puzzle.html");return; }
  digits.forEach((cell,i)=>{
    if(progress.get("digits")[i]===ENVELOPE.code[i]){
      cell.value=ENVELOPE.code[i];lock(cell,i);
    }
  });
  envelope.showModal();
  nextEmpty(0)?.focus();
}
$(".puzzle-link").onclick=openEnvelope;
envelope.querySelector(".dialog-close").onclick=()=>envelope.close();
window.addEventListener("pageshow",()=>{if(envelope.open && progress.opened) envelope.close();});
if(location.hash==="#envelope"){
  history.replaceState(null,"",location.href.split("#")[0]);
  openEnvelope();
}
