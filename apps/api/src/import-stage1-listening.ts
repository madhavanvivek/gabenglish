import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import pg from "pg";
import {importStageOneListeningScripts} from "./stage-one-listening-import.js";

const sourcePath=fileURLToPath(new URL("../../../content/seed/stage-one-listening-script-pack.json",import.meta.url));
const source=JSON.parse(await readFile(sourcePath,"utf8")) as {
 version:string;
 audio_assets:Array<{id:string;lesson_id:string;title:string} & Record<string,unknown>>;
};
const dryRun=process.argv.includes("--dry-run");
if(dryRun){
 const ids=new Set<string>();
 if(!source.version||!Array.isArray(source.audio_assets)||source.audio_assets.length===0)throw new Error("The Stage 1 listening script pack is empty or malformed.");
 for(const item of source.audio_assets){
  if(!item.id||!item.lesson_id||!item.title||ids.has(item.id))throw new Error("Every listening script needs a unique ID, lesson ID and title.");
  ids.add(item.id);
 }
 process.stdout.write(`Validated ${source.audio_assets.length} unique Stage 1 listening scripts for import.\\n`);
 process.exit(0);
}
const databaseUrl=process.env.DATABASE_URL;
if(!databaseUrl)throw new Error("DATABASE_URL is required to import Stage 1 listening scripts.");
const pool=new pg.Pool({connectionString:databaseUrl,max:1,connectionTimeoutMillis:5000});
const client=await pool.connect();
try{
 await client.query("BEGIN");
 const count=await importStageOneListeningScripts(client,source);
 await client.query("COMMIT");
 process.stdout.write(`Imported ${count} Stage 1 listening scripts; existing reviewer decisions were preserved when source content was unchanged.\\n`);
}catch(error){
 await client.query("ROLLBACK");
 throw error;
}finally{
 client.release();
 await pool.end();
}
