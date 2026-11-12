// Local-only adapter. Production uses the D1 binding supplied by Sites.
import http from "node:http";
import {DatabaseSync} from "node:sqlite";
import {mkdirSync,readFileSync,readdirSync} from "node:fs";
import "./build.mjs";
const worker=(await import("../dist/server/index.js")).default;
mkdirSync(".preview",{recursive:true});
const db=new DatabaseSync(".preview/waitlist.sqlite");
db.exec("CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY)");
for(const n of readdirSync("drizzle").filter(x=>x.endsWith(".sql")).sort()){
 if(!db.prepare("SELECT 1 FROM migrations WHERE name=?").get(n)){
 db.exec("BEGIN");try{db.exec(readFileSync("drizzle/"+n,"utf8"));db.prepare("INSERT INTO migrations VALUES (?)").run(n);db.exec("COMMIT");}catch(e){db.exec("ROLLBACK");throw e;}}
}
function stmt(q,a=[]){return {bind:(...args)=>stmt(q,args),first:async()=>db.prepare(q).get(...a)??null,run:()=>db.prepare(q).run(...a)}}
const DB={prepare:q=>stmt(q),batch:async qs=>{db.exec("BEGIN");try{const values=qs.map(q=>q.run());db.exec("COMMIT");return values;}catch(e){db.exec("ROLLBACK");throw e;}}};
const i=process.argv.indexOf("--port");const port=Number(i>=0?process.argv[i+1]:process.env.PORT||3000);
http.createServer(async(req,res)=>{try{const body=[];for await(const chunk of req)body.push(chunk);
const origin=req.headers.origin||("https://"+(req.headers["x-forwarded-host"]||req.headers.host));
const result=await worker.fetch(new Request(new URL(req.url,origin),{method:req.method,headers:req.headers,...(body.length?{body:Buffer.concat(body)}:{})}),{DB});
res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));}catch{res.writeHead(500);res.end("Preview error");}}).listen(port,"0.0.0.0",()=>console.log("Preview on "+port));
