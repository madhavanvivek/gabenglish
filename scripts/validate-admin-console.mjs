import {readFile} from "node:fs/promises";
import {Script} from "node:vm";

const html=await readFile(new URL("../apps/admin-console/index.html",import.meta.url),"utf8");
const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].map(match=>match[1]??"").filter(source=>source.trim());
if(scripts.length===0)throw new Error("The administration console has no inline application script.");
if(!html.includes('!ownRoles.includes(review.reviewer_role)||review.status==="approved"'))throw new Error("Approved listening-script sign-offs must not render editable review controls.");
for(const [index,source] of scripts.entries())new Script(source,{filename:`admin-console-inline-${index+1}.js`});
process.stdout.write(`Validated ${scripts.length} inline administration-console script(s).\n`);
