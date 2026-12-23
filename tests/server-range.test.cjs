const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { readFileSync } = require("node:fs");
const path = require("node:path");

test("the preview server supports exact audio ranges, suffixes, HEAD and invalid ranges", async t => {
  const root = path.join(__dirname,"..");
  const server = spawn(process.execPath,["server.mjs"],{cwd:root,env:{...process.env,PORT:"0",HOST:"127.0.0.1"},stdio:["ignore","pipe","pipe"]});
  t.after(() => server.kill());
  const base = await new Promise((resolve,reject) => {
    const timer=setTimeout(()=>reject(new Error("Preview server did not start")),8000);
    server.on("error",error=>{clearTimeout(timer);reject(error);});
    server.stdout.on("data",data=>{
      const match=/http:\/\/127\.0\.0\.1:\d+/.exec(String(data));
      if (match) { clearTimeout(timer); resolve(match[0]); }
    });
  });
  const file=readFileSync(path.join(root,"assets/jingle-bells-fairytale-hq.wav"));
  const url=base+"/assets/jingle-bells-fairytale-hq.wav";
  for (const [range,start,end] of [["bytes=1000000-1000099",1000000,1000099],["bytes=-128",file.length-128,file.length-1]]) {
    const response=await fetch(url,{headers:{Range:range}});
    assert.equal(response.status,206);
    assert.equal(response.headers.get("content-range"),`bytes ${start}-${end}/${file.length}`);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),file.subarray(start,end+1));
  }
  const head=await fetch(url,{method:"HEAD"});
  assert.equal(head.headers.get("accept-ranges"),"bytes");
  assert.equal(Number(head.headers.get("content-length")),file.length);
  for (const range of ["bytes=999999999999-","bytes=-0","bytes=8-2","bytes=0-3,7-9"]) {
    const response=await fetch(url,{headers:{Range:range}});
    assert.equal(response.status,416,range);
    await response.body?.cancel();
  }
});
