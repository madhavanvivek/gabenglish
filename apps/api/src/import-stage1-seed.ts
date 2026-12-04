import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import pg from "pg";
import {stageOneSeedSchema} from "./stage-one-seed.js";
import {importStageOneSeed} from "./stage-one-seed-importer.js";

const databaseUrl=process.env.DATABASE_URL;
if(!databaseUrl)throw new Error("DATABASE_URL is required. Point it at a disposable development database; this importer never selects a production target automatically.");
const seedPath=resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json");
const seed=stageOneSeedSchema.parse(JSON.parse(await readFile(seedPath,"utf8")));
const pool=new pg.Pool({connectionString:databaseUrl,max:1,connectionTimeoutMillis:5000});
try{
 const client=await pool.connect();
 try{
  await client.query("BEGIN");
  const imported=await importStageOneSeed(client,seed);
  await client.query("COMMIT");
  process.stdout.write("Imported "+imported+" Stage 1 draft lessons; no course, lesson or version was published.\\n");
 }catch(error){await client.query("ROLLBACK");throw error;}
 finally{client.release();}
}finally{await pool.end();}
