import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import pg from "pg";

const sourcePath=fileURLToPath(new URL("../../../content/seed/stage-one-listening-script-pack.json",import.meta.url));
const source=JSON.parse(await readFile(sourcePath,"utf8")) as {
 version:string;
 audio_assets:Array<{id:string;lesson_id:string;title:string} & Record<string,unknown>>;
};
if(!source.version||!Array.isArray(source.audio_assets)||source.audio_assets.length===0)throw new Error("The Stage 1 listening script pack is empty or malformed.");
const ids=new Set<string>();
for(const item of source.audio_assets){
 if(!item.id||!item.lesson_id||!item.title||ids.has(item.id))throw new Error("Every listening script needs a unique ID, lesson ID and title.");
 ids.add(item.id);
}
const roles=["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"] as const;
const stableJson=(value:unknown):string=>JSON.stringify(value,(_key,item)=>item&&typeof item==="object"&&!Array.isArray(item)?Object.fromEntries(Object.entries(item).sort(([a],[b])=>a.localeCompare(b))):item);
const dryRun=process.argv.includes("--dry-run");
if(dryRun){process.stdout.write(`Validated ${source.audio_assets.length} unique Stage 1 listening scripts for import.\n`);process.exit(0);}
const databaseUrl=process.env.DATABASE_URL;
if(!databaseUrl)throw new Error("DATABASE_URL is required to import Stage 1 listening scripts.");
const pool=new pg.Pool({connectionString:databaseUrl,max:1,connectionTimeoutMillis:5000});
const client=await pool.connect();
try{
 await client.query("BEGIN");
 for(const item of source.audio_assets){
  const existing=await client.query<{source_version:string;content:unknown}>(
   "SELECT source_version,content FROM stage_one_listening_scripts WHERE id=$1 FOR UPDATE",
   [item.id]
  );
  const content=JSON.stringify(item);
  const contentChanged=existing.rows.length>0&&(
   existing.rows[0]!.source_version!==source.version||
   stableJson(existing.rows[0]!.content)!==stableJson(item)
  );
  await client.query(
   `INSERT INTO stage_one_listening_scripts(id,lesson_id,title,source_version,content)
    VALUES($1,$2,$3,$4,$5::jsonb)
    ON CONFLICT(id) DO UPDATE SET lesson_id=EXCLUDED.lesson_id,title=EXCLUDED.title,
      source_version=EXCLUDED.source_version,content=EXCLUDED.content,updated_at=now()`,
   [item.id,item.lesson_id,item.title,source.version,content]
  );
  if(contentChanged){
   await client.query(
    `UPDATE stage_one_listening_script_reviews
     SET status='pending',reviewer_admin_account_id=NULL,reviewed_at=NULL,notes=NULL,updated_at=now()
     WHERE listening_script_id=$1`,
    [item.id]
   );
  }
  for(const role of roles){
   await client.query(
    "INSERT INTO stage_one_listening_script_reviews(listening_script_id,reviewer_role) VALUES($1,$2) ON CONFLICT(listening_script_id,reviewer_role) DO NOTHING",
    [item.id,role]
   );
  }
 }
 await client.query("COMMIT");
 process.stdout.write(`Imported ${source.audio_assets.length} Stage 1 listening scripts; existing reviewer decisions were preserved.\\n`);
}catch(error){await client.query("ROLLBACK");throw error;}
finally{client.release();await pool.end();}
