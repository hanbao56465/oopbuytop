'use strict'
// Local static-only release. No network before publish. Never send project configuration to Wrangler.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),cp=require('node:child_process'),crypto=require('node:crypto')
const read=f=>fs.readFileSync(f,'utf8'),exists=fs.existsSync
const privateName=/^(?:\.|node_modules$|functions$|_worker(?:\.|$)|_routes\.json$|_middleware\.|wrangler(?:\.|$)|server\.[cm]?js$|worker\.[cm]?js$|package(?:-lock)?\.json$|private$|_private$|_data$|__pages$|_pages$|_media$|__catalog(?:-data)?$|_catalog(?:ue)?$|assets-internal$|catalogue-data$|snapshot\.json$|refresh-state\.json$)|\.(?:ts|tsx|key|pem|env|log|toml|map|sqlite|bak|ps1|cmd|bat|cjs|zip|tgz|py|sh|php)$/i
function walk(dir,cb,skip=()=>false,base=dir){
 for(const e of fs.readdirSync(dir,{withFileTypes:true})){
  let f=path.join(dir,e.name),rel=path.relative(base,f).replaceAll('\\','/')
  assert(!e.isSymbolicLink()&&(e.isFile()||e.isDirectory()),'不接受链接 '+rel)
  if(skip(rel,e))continue
  assert(!privateName.test(e.name)||e.isDirectory()&&rel==='.well-known','非公开或动态文件 '+rel)
  if(e.isDirectory())walk(f,cb,skip,base)
  else cb(f,rel)
 }
}
function copy(src,dst,skip,from){
 let count=0
 walk(src,(f,r)=>{let to=path.join(dst,r);fs.mkdirSync(path.dirname(to),{recursive:true});if(from&&/\.(?:html|txt|css|js|xml|json)$/.test(r))fs.writeFileSync(to,read(f).replaceAll(from.old,from.old.startsWith('http:')?'https://'+from.d:from.d),{flag:'wx'});else fs.copyFileSync(f,to,fs.constants.COPYFILE_EXCL);count++},skip)
 return count
}
function verify(dir,c){
 let count=0,html=0,inner=0
 const digest=crypto.createHash('sha256')
 assert(fs.lstatSync(dir).isDirectory()&&!fs.lstatSync(dir).isSymbolicLink())
 walk(dir,(f,r)=>{
  assert(++count<=20000&&fs.statSync(f).size<=25*1024*1024,'超过静态文件限制 '+r)
  let b=fs.readFileSync(f)
  digest.update(JSON.stringify([r,b.length])).update(b)
  if(/\.(?:html|js|mjs|json|xml|txt|css)$|^_headers$/.test(r)){
   let h=b.toString()
   assert(!/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|Bearer [a-zA-Z0-9._-]{28,}|(?:MATRIX_API_KEY|CLOUDFLARE_API_TOKEN)["']?\s*[:=]\s*["'][^"']{15,}/i.test(h),'疑似凭证 '+r)
   if(r.endsWith('.html')){html++;if((r.includes('/')||c.n==='litbuyspreadsheeten'&&r.startsWith('category-'))&&h.includes('<title'))inner++}
  }
 })
 let home=read(path.join(dir,'index.html')),proof=[home]
 for(let f of ['robots.txt','sitemap.xml','sitemap-index.xml','en/index.html','sitemap-0.xml'])if(exists(path.join(dir,f)))proof.push(read(path.join(dir,f)))
 assert(home.includes('<title')&&proof.some(h=>h.includes('https://'+c.d+'/')||h.includes('https://'+c.d+'"')||h.includes('https://www.'+c.d+'/')),'域名或首页不匹配 '+c.d)
 assert(html>=c.floor&&inner>0,'内页不足 '+html+' / '+c.floor)
 if(c.list)assert(exists(path.join(dir,'static-list/2.html'))&&exists(path.join(dir,'static-list/find.json')),'缺少静态分页')
 if(c.n==='kakobuyspreadsheetde')assert(fs.readdirSync(path.join(dir,'produkte')).length===1500,'德国 Kakobuy 须为 1500 款')
 return {count,html,sha:digest.digest('hex')}
}
for(const f of ['functions','_worker.js','_routes.json','wrangler.toml','wrangler.json','wrangler.jsonc'])assert(!exists(path.join(__dirname,f)), 'Static Pages only: '+f)
console.log(verify(path.join(__dirname,'dist'),{"d":"oopbuytop.net","n":"oopbuytop-git","floor":349}))
