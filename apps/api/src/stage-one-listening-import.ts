import type {PoolClient} from "pg";
import {shouldResetListeningScriptReviews} from "./listening-script-import-policy.js";

export interface StageOneListeningSource {
 version:string;
 audio_assets:Array<{id:string;lesson_id:string;title:string} & Record<string,unknown>>;
}

const reviewerRoles=[
 "kerala_malayalam_editor",
 "english_language_editor",
 "listening_assessment_designer"
] as const;

/**
 * Upsert source scripts and their reviewer slots using the caller's transaction.
 * Existing sign-offs survive byte-equivalent JSON content and source version;
 * any meaningful source change resets all roles before the refreshed script is saved.
 */
export async function importStageOneListeningScripts(
 client:PoolClient,
 source:StageOneListeningSource
):Promise<number>{
 if(!source.version||!Array.isArray(source.audio_assets)||source.audio_assets.length===0){
  throw new Error("The Stage 1 listening script pack is empty or malformed.");
 }
 const ids=new Set<string>();
 for(const item of source.audio_assets){
  if(!item.id||!item.lesson_id||!item.title||ids.has(item.id)){
   throw new Error("Every listening script needs a unique ID, lesson ID and title.");
  }
  ids.add(item.id);
 }
 for(const item of source.audio_assets){
  const existing=await client.query<{source_version:string;content:unknown}>(
   "SELECT source_version,content FROM stage_one_listening_scripts WHERE id=$1 FOR UPDATE",
   [item.id]
  );
  const content=JSON.stringify(item);
  const changed=shouldResetListeningScriptReviews(existing.rows[0],{
   source_version:source.version,
   content:item
  });
  await client.query(
   `INSERT INTO stage_one_listening_scripts(id,lesson_id,title,source_version,content)
    VALUES($1,$2,$3,$4,$5::jsonb)
    ON CONFLICT(id) DO UPDATE SET lesson_id=EXCLUDED.lesson_id,title=EXCLUDED.title,
      source_version=EXCLUDED.source_version,content=EXCLUDED.content,updated_at=now()`,
   [item.id,item.lesson_id,item.title,source.version,content]
  );
  if(changed){
   await client.query(
    `UPDATE stage_one_listening_script_reviews
     SET status='pending',reviewer_admin_account_id=NULL,reviewed_at=NULL,notes=NULL,updated_at=now()
     WHERE listening_script_id=$1`,
    [item.id]
   );
  }
  for(const role of reviewerRoles){
   await client.query(
    "INSERT INTO stage_one_listening_script_reviews(listening_script_id,reviewer_role) VALUES($1,$2) ON CONFLICT(listening_script_id,reviewer_role) DO NOTHING",
    [item.id,role]
   );
  }
 }
 return source.audio_assets.length;
}
