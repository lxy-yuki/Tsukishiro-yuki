// Local static preview. The game keeps player data in the browser.
import { createServer } from "node:http";
import { createReadStream, statSync } from "node:fs";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const types = {".html":"text/html; charset=utf-8", ".css":"text/css", ".js":"text/javascript",
  ".png":"image/png", ".jpg":"image/jpeg", ".svg":"image/svg+xml", ".webp":"image/webp", ".wav":"audio/wav"};
const server = createServer((req,res) => {
  const route = req.url.split("?")[0];
  res.setHeader("X-Content-Type-Options","nosniff");
  try {
    if (!["GET","HEAD"].includes(req.method)) return res.writeHead(405).end();
    if (route === "/favicon.ico") return res.writeHead(204).end();
    const name = route === "/" ? "forum.html" : route.slice(1);
    if (!/^(?:[a-z0-9-]+\.(?:js|html|css)|(?:image|assets)\/[\w.-]+\.(?:png|jpg|svg|webp|wav))$/i.test(name)) {
      return res.writeHead(404).end();
    }
    res.setHeader("Cache-Control","no-cache");
    res.setHeader("Content-Type", types[extname(name)]);
    const file = join(root,name);
    const stat = statSync(file, {throwIfNoEntry:false});
    if (!stat?.isFile()) return res.writeHead(404).end();
    res.setHeader("Content-Length",stat.size);
    if (req.method === "HEAD") return res.end();
    createReadStream(file).on("error",()=>res.destroy()).pipe(res);
  } catch (error) {
    console.error(error.message);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
});
const host = process.env.HOST || "127.0.0.1";
server.listen(Number(process.env.PORT || 8080),host,()=>{
  console.log("Missing Christmas   http://"+host+":"+server.address().port+"/forum.html");
});
