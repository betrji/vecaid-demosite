import {readFile,writeFile,mkdir,copyFile,readdir} from "node:fs/promises";
import path from "node:path";
const types={txt:"text/plain; charset=utf-8",mp4:"video/mp4",html:"text/html; charset=utf-8",css:"text/css; charset=utf-8",js:"text/javascript; charset=utf-8",svg:"image/svg+xml",png:"image/png",webp:"image/webp",jpg:"image/jpeg",jpeg:"image/jpeg",avif:"image/avif",woff2:"font/woff2"};
const files={};
async function collect(p){
 for (const f of await readdir(p,{withFileTypes:true})){
  const file=path.join(p,f.name);
  if(f.isDirectory())await collect(file);
  else {const mime=types[f.name.split(".").pop()];if(!mime)throw Error("Unexpected web asset: "+file);
  files["/"+path.relative("web",file)]={mime,b64:(await readFile(file)).toString("base64")};}
 }
}
await collect("web");
await mkdir("dist/server",{recursive:true});await mkdir("dist/.openai",{recursive:true});
await writeFile("dist/server/index.js","const FILES="+JSON.stringify(files)+";\n"+await readFile("worker/handler.mjs","utf8"));
await copyFile(".openai/hosting.json","dist/.openai/hosting.json");
