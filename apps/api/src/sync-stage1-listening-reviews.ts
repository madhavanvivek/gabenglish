import {readFile,rename,unlink,writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import pg from "pg";
import {projectListeningReviewerNotes,type RegisterDecisionNote,type RegisterReviewerNote,type ListeningReviewStatus} from "./listening-script-review-sync.js";

type ReviewStatus=ListeningReviewStatus;
type ReviewerRecord={status:ReviewStatus;reviewer:string|null;reviewed_at:string|null;notes:RegisterReviewerNote[]};
type RegisterItem={id:string;status:string;reviewers:Record<string,ReviewerRecord>;decision:string|null;decision_notes:RegisterDecisionNote[];updated_at:string|null};
type Register={listening_reviews:RegisterItem[];summary:{lesson_count:number;approved_lessons:number;approved_listening_scripts:number};status:string};
type DbReview={listening_script_id:string;reviewer_role:string;status:ReviewStatus;reviewed_at:Date|string|null;notes:string|null;reviewer_email:string|null;updated_at:Date|string;source_version:string;content:unknown};
const roles=["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"] as const;
const stableJson=(value:unknown):string=>JSON.stringify(value,(_key,item)=>item&&typeof item==="object"&&!Array.isArray(item)?Object.fromEntries(Object.entries(item).sort(([a],[b])=>a.localeCompare(b))):item);
const toIso=(value:Date|string):string=>value instanceof Date?value.toISOString():new Date(value).toISOString();
const root=new URL("../../../",import.meta.url);
const registerPath=fileURLToPath(new URL("content/review/stage-one-review-register.json",root));
const sourcePath=fileURLToPath(new URL("content/seed/stage-one-listening-script-pack.json",root));
const source=JSON.parse(await readFile(sourcePath,"utf8")) as {version:string;audio_assets:Array<{id:string} & Record<string,unknown>>};
const register=JSON.parse(await readFile(registerPath,"utf8")) as Register;
if(!source.version||!Array.isArray(source.audio_assets)||source.audio_assets.length===0)throw new Error("The Stage 1 listening source pack is empty or malformed.");
if(!Array.isArray(register.listening_reviews))throw new Error("The Stage 1 review register has no listening_reviews array.");
const sourceIds=new Set<string>();
for(const item of source.audio_assets){if(!item.id||sourceIds.has(item.id))throw new Error("The Stage 1 source pack contains a missing or duplicate script ID.");sourceIds.add(item.id);}
const byId=new Map(register.listening_reviews.map(item=>[item.id,item]));
if(byId.size!==register.listening_reviews.length)throw new Error("The Stage 1 review register contains duplicate listening script IDs.");
if(source.audio_assets.length!==register.listening_reviews.length)throw new Error("Listening source and review register counts differ.");
for(const item of source.audio_assets)if(!byId.has(item.id))throw new Error("Review register is missing listening script "+item.id);
if(!process.env.DATABASE_URL)throw new Error("DATABASE_URL is required to read authenticated listening-script reviews.");
const write=process.argv.includes("--write");
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:5000});
try{
 const result=await pool.query<DbReview>(
  `SELECT r.listening_script_id,r.reviewer_role,r.status,r.reviewed_at,r.notes,
          a.email_normalized AS reviewer_email,r.updated_at,s.source_version,s.content
   FROM stage_one_listening_script_reviews r
   JOIN stage_one_listening_scripts s ON s.id=r.listening_script_id
   LEFT JOIN admin_accounts a ON a.id=r.reviewer_admin_account_id
   ORDER BY r.listening_script_id,r.reviewer_role`
 );
 const expected=new Map(source.audio_assets.map(item=>[item.id,item]));
 const seen=new Set<string>();
 for(const row of result.rows){
  const sourceItem=expected.get(row.listening_script_id);
  if(!sourceItem)throw new Error("Database contains a listening review for an unknown script: "+row.listening_script_id);
  if(row.source_version!==source.version||stableJson(row.content)!==stableJson(sourceItem))throw new Error("Database script content is stale or differs from the source pack: "+row.listening_script_id+". Re-import and obtain fresh editorial sign-offs before syncing.");
  if(!(roles as readonly string[]).includes(row.reviewer_role))throw new Error("Database contains an unsupported listening reviewer role: "+row.reviewer_role);
  const key=row.listening_script_id+"|"+row.reviewer_role;
  if(seen.has(key))throw new Error("Duplicate database reviewer record: "+key);
  seen.add(key);
  const item=byId.get(row.listening_script_id)!;
  const review=item.reviewers[row.reviewer_role];
  if(!review)throw new Error("Register is missing reviewer role "+row.reviewer_role+" for "+row.listening_script_id);
  if(row.status==="pending"){
   review.status="pending";review.reviewer=null;review.reviewed_at=null;review.notes=[];
  }else{
   if(!row.reviewer_email||!row.reviewed_at)throw new Error("Active database review is missing authenticated reviewer identity or timestamp: "+key);
   review.status=row.status;
   review.reviewer=row.reviewer_email;
   review.reviewed_at=toIso(row.reviewed_at);
   review.notes=projectListeningReviewerNotes({status:row.status,notes:row.notes,reviewer:row.reviewer_email,reviewedAt:row.reviewed_at});
  }
  const updated=toIso(row.updated_at);
  if(!item.updated_at||updated>item.updated_at)item.updated_at=updated;
 }
 const requiredCount=source.audio_assets.length*roles.length;
 if(seen.size!==requiredCount)throw new Error("Expected "+requiredCount+" reviewer rows from PostgreSQL; found "+seen.size+". Import the complete listening-script pack before syncing.");
 let approvedCount=0;
 for(const item of register.listening_reviews){
  const approvals=roles.map(role=>item.reviewers[role]);
  const allApproved=approvals.every(review=>review?.status==="approved");
  const hasChanges=approvals.some(review=>review?.status==="changes_requested");
  const inReview=approvals.some(review=>review?.status==="in_review");
  item.status=allApproved?"approved":hasChanges?"changes_requested":inReview?"in_review":"pending_review";
  item.decision=allApproved?"approved":null;
  item.decision_notes=allApproved?[]:roles.flatMap(role=>(item.reviewers[role]?.notes??[]).map(note=>({...note,role})));
  if(allApproved)approvedCount++;
 }
 register.summary.approved_listening_scripts=approvedCount;
 register.status=register.summary.approved_listening_scripts===register.listening_reviews.length&&register.summary.approved_lessons===register.summary.lesson_count?"approved":"review_in_progress";
 const output=JSON.stringify(register,null,2)+"\n";
 if(write){
  const temporaryPath=registerPath+"."+process.pid+".tmp";
  try{
   await writeFile(temporaryPath,output,{encoding:"utf8",flag:"wx"});
   await rename(temporaryPath,registerPath);
  }finally{
   await unlink(temporaryPath).catch(error=>{
    if((error as NodeJS.ErrnoException).code!=="ENOENT")throw error;
   });
  }
  process.stdout.write("Synced "+seen.size+" authenticated listening reviewer decisions into the source register. "+approvedCount+" of "+source.audio_assets.length+" scripts have all three editorial approvals.\\n");
 }else{
  process.stdout.write("Dry run: "+seen.size+" authenticated reviewer decisions are ready to sync; "+approvedCount+" of "+source.audio_assets.length+" scripts have all three editorial approvals. No files changed. Re-run with --write to update the source register.\n");
 }
}finally{await pool.end();}
