import {readFile} from "node:fs/promises";
import type {StageOneEnrichmentImport} from "./stage-one-seed-importer.js";
import {resolve} from "node:path";
import pg from "pg";
import {stageOneSeedSchema} from "./stage-one-seed.js";
import {importStageOneSeed} from "./stage-one-seed-importer.js";

const databaseUrl=process.env.DATABASE_URL;
if(!databaseUrl)throw new Error("DATABASE_URL is required. Point it at a disposable development database; this importer never selects a production target automatically.");
const seedPath=resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json");
const seed=stageOneSeedSchema.parse(JSON.parse(await readFile(seedPath,"utf8")));
const registerPath=resolve(process.cwd(),"../../content/review/stage-one-review-register.json");
const reviewRegister=JSON.parse(await readFile(registerPath,"utf8"));
const enrichmentReviews=Array.isArray(reviewRegister.enrichment_reviews)?reviewRegister.enrichment_reviews:[];
let enrichment:StageOneEnrichmentImport|undefined;
if(enrichmentReviews.length>0&&enrichmentReviews.every((review:unknown)=>!!review&&typeof review==="object"&&(review as Record<string,unknown>).status==="approved"&&(review as Record<string,unknown>).decision==="approved")){
 const sourcePaths=[...new Set(enrichmentReviews.map((review:Record<string,unknown>)=>review.source))];
 const sources=await Promise.all(sourcePaths.map(async(sourcePath)=>{
  if(typeof sourcePath!=="string"||!/^content\\/editorial\\/stage-one-enrichment-batch-\\d{2}\\.json$/u.test(sourcePath))throw new Error("The approved enrichment register contains an invalid source path.");
  const batchPath=resolve(process.cwd(),"../../",sourcePath);
  return {sourcePath,batch:JSON.parse(await readFile(batchPath,"utf8"))};
 }));
 enrichment={sources,register:reviewRegister};
}
const pool=new pg.Pool({connectionString:databaseUrl,max:1,connectionTimeoutMillis:5000});
try{
 const client=await pool.connect();
 try{
  await client.query("BEGIN");
  const imported=await importStageOneSeed(client,seed,enrichment);
  await client.query("COMMIT");
  process.stdout.write("Imported "+imported+" Stage 1 draft lessons; no course, lesson or version was published.\n");
 }catch(error){await client.query("ROLLBACK");throw error;}
 finally{client.release();}
}finally{await pool.end();}
