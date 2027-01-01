import {describe,expect,it} from "vitest";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {stageOneSeedSchema} from "./stage-one-seed.js";
import {projectStageOneSeedLessonContent} from "./stage-one-seed-importer.js";
import {projectLearnerLessonContent} from "@gabenglish/contracts";

const approvedReview={
 id:"ml-en-stage1-enrichment-batch-01::ml-en.stage1.introductions",
 kind:"enrichment",
 lesson_id:"ml-en.stage1.introductions",
 source:"content/editorial/stage-one-enrichment-batch-01.json",
 status:"approved",
 decision:"approved",
 reviewers:{
  kerala_malayalam_editor:{status:"approved",reviewer:"Malayalam editor",reviewed_at:"2026-12-18T08:00:00Z"},
  english_language_editor:{status:"approved",reviewer:"English editor",reviewed_at:"2026-12-18T08:01:00Z"},
  learning_designer:{status:"approved",reviewer:"Learning designer",reviewed_at:"2026-12-18T08:02:00Z"}
 }
};

describe("Stage 1 importer lesson projection",()=>{
 it("keeps the default seed projection unchanged when enrichment is not supplied",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  const seed=stageOneSeedSchema.parse(raw);
  const item=seed.items.find(entry=>entry.id==="ml-en.stage1.introductions")!;
  const projected=projectStageOneSeedLessonContent(item);
  expect(projected).toHaveProperty("authoring.prerequisites");
  expect((projected.blocks as unknown as Array<{type:string}>).some(block=>block.type==="independent_practice")).toBe(false);
 });
 it("adds only approved learner-safe practice while preserving seed authoring metadata",async()=>{
  const [raw,batchRaw]=await Promise.all([
   readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"),
   readFile(resolve(process.cwd(),"../../content/editorial/stage-one-enrichment-batch-01.json"),"utf8")
  ]);
  const seed=stageOneSeedSchema.parse(JSON.parse(raw));
  const item=seed.items.find(entry=>entry.id==="ml-en.stage1.introductions")!;
  const batch=JSON.parse(batchRaw);
  const enrichment={
   sources:[{sourcePath:approvedReview.source,batch}],
   register:{
    policy:{learner_import_blocked_until_all_required_reviews_approved:true},
    summary:{enrichment_entry_count:1},
    enrichment_reviews:[approvedReview]
   }
  };
  const projected=projectStageOneSeedLessonContent(item,enrichment);
  expect(projected).toHaveProperty("authoring.prerequisites");
  const learnerBlocks=projected.blocks as unknown as Array<{type:string;[key:string]:unknown}>;
  const practice=learnerBlocks.find(block=>block.type==="independent_practice");
  expect(practice).toMatchObject({type:"independent_practice",prompt_ml:batch.lessons.find((entry:any)=>entry.lesson_id===item.id).independent_practice.prompt_ml});
  expect(practice).not.toHaveProperty("common_errors");
  expect(projected.authoring.tutor_coaching?.common_errors).toEqual(batch.lessons.find((entry:any)=>entry.lesson_id===item.id).common_errors);
  const spacedReview=learnerBlocks.find(block=>block.type==="spaced_review");
  expect(spacedReview).toMatchObject({type:"spaced_review",prompt_ml:batch.lessons.find((entry:any)=>entry.lesson_id===item.id).spaced_review.prompt_ml});
  expect(JSON.stringify(practice)).not.toMatch(/expected_evidence|reviewer|accepted_answers|reference_answer/);
  expect(JSON.stringify(spacedReview)).not.toMatch(/success_criteria|assessment_score|mastery/);
  const learnerProjection=projectLearnerLessonContent(projected);
  expect(learnerProjection).not.toBeNull();
  expect(learnerProjection).not.toHaveProperty("authoring");
  expect(JSON.stringify(learnerProjection?.blocks)).not.toMatch(/common_errors|tutor_coaching|learner_response_pattern|likely_issue|accepted_repairs|expected_evidence|success_criteria/);
 });
 it("keeps the real Stage 1 enrichment register locked while reviews are pending",async()=>{
  const register=JSON.parse(await readFile(resolve(process.cwd(),"../../content/review/stage-one-review-register.json"),"utf8"));
  expect(register.summary.enrichment_entry_count).toBe(register.enrichment_reviews.length);
  expect(register.summary.approved_enrichment_entries).toBe(0);
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  const seed=stageOneSeedSchema.parse(raw);
  const item=seed.items.find(entry=>entry.id==="ml-en.stage1.introductions")!;
  expect(()=>projectStageOneSeedLessonContent(item,{sources:[],register})).toThrow(/until every required enrichment entry is approved/);
 });
 it("refuses to import enrichment while any required entry remains unapproved",async()=>{
  const [raw,batchRaw]=await Promise.all([
   readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"),
   readFile(resolve(process.cwd(),"../../content/editorial/stage-one-enrichment-batch-01.json"),"utf8")
  ]);
  const seed=stageOneSeedSchema.parse(JSON.parse(raw));
  const item=seed.items.find(entry=>entry.id==="ml-en.stage1.introductions")!;
  expect(()=>projectStageOneSeedLessonContent(item,{
   sources:[{sourcePath:approvedReview.source,batch:JSON.parse(batchRaw)}],
   register:{policy:{learner_import_blocked_until_all_required_reviews_approved:true},summary:{enrichment_entry_count:1},enrichment_reviews:[{...approvedReview,status:"pending_review",decision:null}]}
  })).toThrow(/until every required enrichment entry is approved/);
 });
});
