import type {PoolClient} from "pg";

export function stageOneModuleDescription(lessonCount:number):string{
 if(!Number.isSafeInteger(lessonCount)||lessonCount<1)throw new Error("Stage 1 module requires at least one lesson.");
 return `${lessonCount} beginner lessons for everyday communication`;
}
import {learnerLessonContentSchema,type LearnerLessonContent} from "@gabenglish/contracts";
import {mapStageOneSeedItem,canonicalJson,type StageOneSeed,type StageOneSeedItem} from "./stage-one-seed.js";
import {appendApprovedStageOneIndependentPracticeForLesson,getApprovedStageOneTutorCoachingForLesson,type StageOneTutorCoachingError} from "./stage-one-enrichment.js";

/** Import the canonical Stage 1 pack inside the caller's transaction. Safe to repeat; never overwrites reviewed or published versions. */
export type StageOneEnrichmentImport={sources:readonly {sourcePath:string;batch:unknown}[];register:unknown};


type StageOneProjectedContent=Omit<ReturnType<typeof mapStageOneSeedItem>,"blocks"|"authoring">&{blocks:LearnerLessonContent["blocks"];authoring:ReturnType<typeof mapStageOneSeedItem>["authoring"]&{tutor_coaching?:{common_errors:StageOneTutorCoachingError[]}}};

export function projectStageOneSeedLessonContent(item:StageOneSeedItem,enrichment?:StageOneEnrichmentImport):StageOneProjectedContent{
 const baseContent=mapStageOneSeedItem(item);
 const content=enrichment?{...appendApprovedStageOneIndependentPracticeForLesson(baseContent,item.id,enrichment.sources,enrichment.register),authoring:{...baseContent.authoring,tutor_coaching:{common_errors:getApprovedStageOneTutorCoachingForLesson(item.id,enrichment.sources,enrichment.register)}}}:baseContent;
 if(!learnerLessonContentSchema.safeParse(content).success)throw new Error("Generated learner content failed schema validation for "+item.id);
 return content as StageOneProjectedContent;
}

export async function importStageOneSeed(client:PoolClient,seed:StageOneSeed,enrichment?:StageOneEnrichmentImport):Promise<number>{
 let imported=0;
 await client.query(
  "INSERT INTO proficiency_levels(code,name,sort_order) SELECT 'gabenglish-beginner','Beginner',COALESCE(MAX(sort_order),0)+1 FROM proficiency_levels ON CONFLICT(code) DO NOTHING"
 );
 const level=await client.query<{id:string}>("SELECT id FROM proficiency_levels WHERE code='gabenglish-beginner'");
 if(!level.rows[0])throw new Error("Could not resolve the beginner proficiency level.");
 await client.query(
  "INSERT INTO learning_stages(proficiency_level_id,code,name,description,sort_order) SELECT $1,'stage-1','Stage 1','Malayalam-supported English foundations',COALESCE(MAX(sort_order),0)+1 FROM learning_stages ON CONFLICT(code) DO NOTHING",
  [level.rows[0].id]
 );
 const stage=await client.query<{id:string;proficiency_level_id:string}>("SELECT id,proficiency_level_id FROM learning_stages WHERE code='stage-1'");
 if(!stage.rows[0]||stage.rows[0].proficiency_level_id!==level.rows[0].id)throw new Error("The existing Stage 1 record is not linked to the expected beginner level.");
 await client.query(
  "INSERT INTO courses(learning_stage_id,code,title,description,sort_order,status,learning_direction,source_language,target_language,support_language) SELECT $1,'ml-en-stage1-starter','Malayalam to English — Stage 1','Beginner foundations for everyday spoken English',COALESCE(MAX(sort_order),0)+1,'draft','ml_to_en','ml','en','ml' FROM courses ON CONFLICT(code) DO NOTHING",
  [stage.rows[0].id]
 );
 const course=await client.query<{id:string;status:string;learning_direction:string;learning_stage_id:string}>("SELECT id,status,learning_direction,learning_stage_id FROM courses WHERE code='ml-en-stage1-starter' FOR UPDATE");
 if(!course.rows[0]||course.rows[0].status!=="draft"||course.rows[0].learning_direction!=="ml_to_en"||course.rows[0].learning_stage_id!==stage.rows[0].id)throw new Error("The target course exists but is not a compatible unpublished Stage 1 Malayalam-to-English course.");
 const moduleResult=await client.query<{id:string}>(
  "INSERT INTO modules(course_id,title,description,sort_order) VALUES($1,'Everyday foundations',$2,1) ON CONFLICT(course_id,sort_order) DO NOTHING RETURNING id",
  [course.rows[0].id,stageOneModuleDescription(seed.items.length)]
 );
 const module=moduleResult.rows[0]?.id
  ?{id:moduleResult.rows[0].id,title:"Everyday foundations"}
  :(await client.query<{id:string;title:string}>("SELECT id,title FROM modules WHERE course_id=$1 AND sort_order=1",[course.rows[0].id])).rows[0];
 if(!module||module.title!=="Everyday foundations")throw new Error("The Stage 1 module slot is already occupied by different curriculum content.");
 await client.query("UPDATE modules SET description=$2 WHERE id=$1 AND description='Five introductory speaking lessons'",[module.id,stageOneModuleDescription(seed.items.length)]);
 for(const [index,item] of seed.items.entries()){
  const slug=item.id.replace(/[^a-z0-9-]/gi,"-").toLowerCase();
  const inserted=await client.query<{id:string}>(
   "INSERT INTO lessons(module_id,slug,title,sort_order,status) VALUES($1,$2,$3,$4,'draft') ON CONFLICT(slug) DO NOTHING RETURNING id",
   [module.id,slug,item.title,index+1]
  );
  const lesson=inserted.rows[0]?.id
   ?{id:inserted.rows[0].id,status:"draft"}
   :(await client.query<{id:string;status:string;module_id:string}>("SELECT id,status,module_id FROM lessons WHERE slug=$1 FOR UPDATE",[slug])).rows[0];
  if(!lesson||lesson.status!=="draft")throw new Error("Lesson "+slug+" already exists outside draft status; refusing to modify it.");
  const parent=await client.query<{module_id:string}>("SELECT module_id FROM lessons WHERE id=$1",[lesson.id]);
  if(parent.rows[0]?.module_id!==module.id)throw new Error("Lesson "+slug+" belongs to a different module; refusing to reparent it.");
  const content=projectStageOneSeedLessonContent(item,enrichment);
  const insertedVersion=await client.query<{id:string}>(
   "INSERT INTO lesson_versions(lesson_id,version_number,content,status,learning_direction,source_language,target_language,script_mode,register,dialect_scope,educator_review_status) VALUES($1,1,$2::jsonb,'draft','ml_to_en','ml','en','native_script','neutral','Kerala Malayalam; editorial verification pending','not_reviewed') ON CONFLICT(lesson_id,version_number) DO NOTHING RETURNING id",
   [lesson.id,JSON.stringify(content)]
  );
  if(!insertedVersion.rows[0]){
   const existing=await client.query<{content:unknown;status:string;educator_review_status:string}>("SELECT content,status,educator_review_status FROM lesson_versions WHERE lesson_id=$1 AND version_number=1",[lesson.id]);
   if(!existing.rows[0]||canonicalJson(existing.rows[0].content)!==canonicalJson(content))throw new Error("Immutable lesson version mismatch for "+slug+"; increment the source content version before importing changes.");
   if(existing.rows[0].status!=="draft"||existing.rows[0].educator_review_status!=="not_reviewed")throw new Error("Existing version for "+slug+" has entered review/publication; refusing to alter it.");
  }
  imported++;
 }
 return imported;
}
