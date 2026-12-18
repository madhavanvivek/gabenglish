import {lstatSync,mkdirSync,readFileSync,realpathSync,readlinkSync,writeFileSync} from "node:fs";
import {basename,dirname,relative,resolve,sep,isAbsolute} from "node:path";
import {spawnSync} from "node:child_process";

const args=process.argv.slice(2);
if(args[0]==="--")args.shift();
const values=new Map();
const allowed=new Set(["--kind","--role","--out"]);
for(let index=0;index<args.length;index++){
 const flag=args[index];
 if(flag==="--help"){
  console.log("Usage: pnpm stage1:review-bundle -- --kind lesson|listening_script --role ROLE --out FILE");
  process.exit(0);
 }
 if(!allowed.has(flag)||values.has(flag.slice(2)))throw new Error(`Unknown or duplicate option: ${flag}`);
 if(!args[index+1]||args[index+1].startsWith("--"))throw new Error(`Expected a value after ${flag}.`);
 values.set(flag.slice(2),args[++index]);
}
const kind=values.get("kind");
const role=values.get("role");
const outputPath=values.get("out");
if(!["lesson","listening_script"].includes(kind))throw new Error("--kind must be lesson or listening_script.");
if(!role)throw new Error("--role is required.");
if(!outputPath)throw new Error("--out is required; bundle generation never overwrites review-register data.");

const root=process.cwd();
const destination=resolve(root,outputPath);
// Resolve existing symlinks in both the repository root and output path
// before enforcing the boundary. Find the nearest existing ancestor without
// creating directories: even a rejected path must not mutate the repository.
const realRoot=realpathSync(root);
let existingAncestor=destination;
const missingSegments=[];
const visitedSymlinks=new Set();
while(true){
 if(visitedSymlinks.has(existingAncestor)){
  throw new Error(`--out contains a symbolic-link cycle at: ${existingAncestor}`);
 }
 let stat;
 try{stat=lstatSync(existingAncestor);}catch(error){
  if(error?.code==="ELOOP"){
   throw new Error("--out contains a symbolic-link cycle at: "+existingAncestor);
  }
  if(error?.code!=="ENOENT"&&error?.code!=="ENOTDIR")throw error;
 }
 if(stat?.isSymbolicLink()){
  // Follow even dangling links: writeFile would follow one and could create a
  // target inside the repository despite existsSync reporting it as absent.
  visitedSymlinks.add(existingAncestor);
  existingAncestor=resolve(dirname(existingAncestor),readlinkSync(existingAncestor));
  continue;
 }
 if(stat)break;
 missingSegments.unshift(basename(existingAncestor));
 const parent=dirname(existingAncestor);
 if(parent===existingAncestor)throw new Error("Could not resolve the requested output path.");
 existingAncestor=parent;
}
const realDestination=resolve(realpathSync(existingAncestor),...missingSegments);
const relativeDestination=relative(realRoot,realDestination);
const writesInsideRepository=relativeDestination===""||!(relativeDestination===".."||relativeDestination.startsWith(`..${sep}`)||isAbsolute(relativeDestination));
if(writesInsideRepository){
 throw new Error("--out must resolve outside the repository, including through symlinks; use a temporary or external review-output directory.");
}
const readJson=path=>JSON.parse(readFileSync(resolve(root,path),"utf8"));
const pack=kind==="lesson"
 ?readJson("content/seed/ml-en-stage1-starter-pack.json")
 :readJson("content/seed/stage-one-listening-script-pack.json");
const register=readJson("content/review/stage-one-review-register.json");
const items=kind==="lesson"?pack.items:pack.audio_assets;
const reviews=kind==="lesson"?register.lesson_reviews:register.listening_reviews;
const reviewById=new Map(reviews.map(review=>[review.id,review]));
if(!Array.isArray(items)||items.length===0)throw new Error(`No ${kind} items were found.`);
const packetGenerator=resolve(root,"scripts/generate-stage-one-review-packet.mjs");
const sections=[];
const index=[];
for(const item of items){
 const review=reviewById.get(item.id);
 if(!review)throw new Error(`No review-register entry exists for ${item.id}.`);
 const result=spawnSync(process.execPath,[packetGenerator,"--kind",kind,"--id",item.id,"--role",role],{cwd:root,encoding:"utf8"});
 if(result.status!==0)throw new Error(`Could not generate packet for ${item.id}: ${(result.stderr||result.stdout||"unknown error").trim()}`);
 const roleStatus=review.reviewers?.[role]?.status??"missing";
 index.push({id:item.id,title:item.title,status:review.status,roleStatus});
 sections.push(result.stdout.trim());
}
const lines=[
 "# Gabenglish Stage 1 editorial review bundle","",
 `- **Type:** ${kind}`,
 `- **Reviewer role:** ${role}`,
 `- **Items included:** ${items.length}`,
 "- **Effect:** review aid only; no approval, publication, audio status or register data is changed.",
 "",
 "## Review index",
 ...index.map((entry,i)=>`${i+1}. [${entry.title}](#item-${i+1}) — ${entry.id}; item: ${entry.status}; role: ${entry.roleStatus}`),
 "",
 ...sections.flatMap((section,i)=>[`<a id="item-${i+1}"></a>`,section,""])
];
const output=lines.join("\n").replace(/\n{3,}/g,"\n\n").trim()+"\n";
mkdirSync(dirname(destination),{recursive:true});
writeFileSync(destination,output);
console.log(`Wrote ${items.length} ${kind} review packets for ${role}: ${outputPath}`);
