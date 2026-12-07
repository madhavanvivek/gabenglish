import {describe,it,expect} from "vitest";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {stageOneSeedSchema,mapStageOneSeedItem,canonicalJson} from "./stage-one-seed.js";
import {canRetireUnreviewedDraftVersion,planStageOneLessonVersion,stageOneModuleDescription} from "./stage-one-seed-importer.js";
import {learnerLessonContentSchema,projectLearnerLessonContent,evaluateAuthoredExercise} from "@gabenglish/contracts";

describe("Stage 1 seed import mapping",()=>{
 it("describes the module from the imported lesson count without stale fixed totals",()=>{
  expect(stageOneModuleDescription(20)).toBe("20 beginner lessons for everyday communication");
  expect(stageOneModuleDescription(5)).toBe("5 beginner lessons for everyday communication");
  expect(()=>stageOneModuleDescription(0)).toThrow("at least one lesson");
  expect(()=>stageOneModuleDescription(1.5)).toThrow("at least one lesson");
 });
 it("keeps an unchanged reviewed lesson version idempotent on re-import",()=>{
  const content={schema_version:1,blocks:[{type:"text",body:"Reviewed lesson"}]};
  expect(planStageOneLessonVersion([{version_number:1,content}],content)).toEqual({unchanged:true,versionNumber:1});
 });
 it("creates the next immutable lesson version when seed content changes",()=>{
  const original={schema_version:1,blocks:[{type:"text",body:"Original lesson"}]};
  const revised={schema_version:1,blocks:[{type:"text",body:"Revised lesson"}]};
  expect(planStageOneLessonVersion([{version_number:1,content:original}],revised)).toEqual({unchanged:false,versionNumber:2});
 });
 it("continues the version sequence when a lesson already has multiple revisions",()=>{
  expect(planStageOneLessonVersion([
   {version_number:3,content:{body:"v3"}},
   {version_number:2,content:{body:"v2"}},
   {version_number:1,content:{body:"v1"}}
  ],{body:"v4"})).toEqual({unchanged:false,versionNumber:4});
 });
 it("finds the latest revision by version number even if records arrive unordered",()=>{
  const latest={body:"current",metadata:{source:"seed",revision:2}};
  expect(planStageOneLessonVersion([
   {version_number:1,content:{body:"older"}},
   {version_number:3,content:latest},
   {version_number:2,content:{body:"middle"}}
  ],{metadata:{revision:2,source:"seed"},body:"current"})).toEqual({unchanged:true,versionNumber:3});
 });
 it("retires only unreviewed draft versions when seed content changes",()=>{
  expect(canRetireUnreviewedDraftVersion({status:"draft",educator_review_status:"not_reviewed"})).toBe(true);
  expect(canRetireUnreviewedDraftVersion({status:"draft",educator_review_status:"pending"})).toBe(true);
  expect(canRetireUnreviewedDraftVersion({status:"draft",educator_review_status:"in_review"})).toBe(false);
  expect(canRetireUnreviewedDraftVersion({status:"draft",educator_review_status:"approved"})).toBe(false);
  expect(canRetireUnreviewedDraftVersion({status:"draft",educator_review_status:"rejected"})).toBe(false);
  expect(canRetireUnreviewedDraftVersion({status:"published",educator_review_status:"approved"})).toBe(false);
 });
 it("maps the complete starter pack into learner content while retaining private answer keys",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  const seed=stageOneSeedSchema.parse(raw);
  expect(seed.items).toHaveLength(21);
  expect(seed.items.reduce((sum,item)=>sum+item.body.guided_practice.length,0)).toBe(63);
  expect(seed.items.every(item=>item.body.vocabulary.length>=3)).toBe(true);
  expect(seed.items.reduce((sum,item)=>sum+item.body.vocabulary.length,0)).toBe(64);
  expect(new Set(seed.items.map(item=>item.id)).size).toBe(21);
  const ids=new Set(seed.items.map(item=>item.id));
  for(const item of seed.items)for(const prerequisite of item.prerequisites)expect(ids.has(prerequisite)).toBe(true);
  const exerciseIds=seed.items.flatMap(item=>item.body.guided_practice.map((_,index)=>item.id+"-"+index));
  expect(new Set(exerciseIds).size).toBe(63);
  expect(seed.items.every(item=>item.editorial.review_status==="pending"&&item.status==="draft")).toBe(true);
  const cafeLesson=seed.items.find(item=>item.id==="ml-en.stage1.cafe-and-restaurant");
  expect(cafeLesson).toBeDefined();
  expect(cafeLesson?.prerequisites).toEqual(["ml-en.stage1.food-and-drinks","ml-en.stage1.polite-requests"]);
  expect(cafeLesson?.body.guided_practice).toHaveLength(3);
  expect(cafeLesson?.body.vocabulary).toHaveLength(4);
  expect(learnerLessonContentSchema.safeParse(mapStageOneSeedItem(cafeLesson!)).success).toBe(true);

  expect(seed.items.filter(item=>item.body.listening_activity).map(item=>item.body.listening_activity?.id).sort()).toEqual(["appointment-call","asking-directions","bus-to-town","cafe-order","family-introduction","morning-routine","shop-notebook","work-and-study-intro"]);
  for(const item of seed.items.filter(item=>item.body.listening_activity)){
   const mapped=mapStageOneSeedItem(item);
   const listening=mapped.blocks.find(block=>block.type==="listening");
   expect(listening).toBeDefined();
   expect(learnerLessonContentSchema.safeParse(mapped).success).toBe(true);
   expect(listening?.type==="listening"?listening.turns.length:0).toBeGreaterThanOrEqual(5);
   expect(listening?.type==="listening"?listening.comprehension.length:0).toBe(2);
   const comprehensionExercises=mapped.blocks.filter(block=>block.type==="exercise"&&block.id.startsWith(item.body.listening_activity!.id));
   expect(comprehensionExercises).toHaveLength(2);
   expect(comprehensionExercises[0]).toMatchObject({response_type:"text",accepted_answers:item.body.listening_activity!.comprehension[0].accepted_meanings,incorrect_feedback_category:"meaning"});
   const learnerSafe=projectLearnerLessonContent(mapped);
   const projectedChecks=learnerSafe?.blocks.filter(block=>block.type==="exercise"&&block.id.startsWith(item.body.listening_activity!.id));
   expect(projectedChecks).toHaveLength(2);
   expect(projectedChecks?.[0]).not.toHaveProperty("accepted_answers");
   const firstListeningCheck=comprehensionExercises[0]!;
   const acceptedMeanings=item.body.listening_activity!.comprehension[0].accepted_meanings;
   for(const acceptedMeaning of acceptedMeanings){
    expect(evaluateAuthoredExercise(firstListeningCheck,acceptedMeaning)).toMatchObject({correct:true});
   }
   expect(evaluateAuthoredExercise(firstListeningCheck,"An unrelated answer.")).toMatchObject({correct:false});
   expect(firstListeningCheck).not.toHaveProperty("stage_one_domain");
  }
  expect(seed.items.every(item=>(item.body.teaching_points?.length??0)>=2)).toBe(true);
  expect(seed.items.every(item=>learnerLessonContentSchema.safeParse(mapStageOneSeedItem(item)).success)).toBe(true);
  const content=mapStageOneSeedItem(seed.items[0]);
  expect(learnerLessonContentSchema.safeParse(content).success).toBe(true);
  const firstAlternativePoint=seed.items.flatMap(item=>item.body.teaching_points.map(point=>({lesson:item,point}))).find(entry=>entry.point.accepted_alternatives.length>0);
  expect(firstAlternativePoint).toBeDefined();
  const mappedAlternativeContent=mapStageOneSeedItem(firstAlternativePoint!.lesson);
  const exampleBlock=mappedAlternativeContent.blocks.find((block)=>block.type==="examples");
  expect(exampleBlock?.type==="examples"?exampleBlock.items[0]:null).toMatchObject({target:firstAlternativePoint!.point.target_en,alternatives:firstAlternativePoint!.point.accepted_alternatives});
  const vocabulary=content.blocks.find((block)=>block.type==="vocabulary");
  expect(vocabulary?.type==="vocabulary"?vocabulary.items:[]).toHaveLength(3);
  expect(vocabulary?.type==="vocabulary"?vocabulary.items[0]:null).toMatchObject({term:"name",meaning:"പേര്",example:"My name is Anu.",example_translation:"എന്റെ പേര് അനു ആണ്."});
  expect(seed.items[0].body.vocabulary[0]).toMatchObject({en:"name",ml:"പേര്",example:"My name is Anu.",example_ml:"എന്റെ പേര് അനു ആണ്."});
  const exercises=content.blocks.filter((block)=>block.type==="exercise");
  expect(exercises).toHaveLength(3);
  expect(exercises[0]).toMatchObject({response_type:"text",accepted_answers:["My name is Rahul.","I'm Rahul."]});
  const projected=projectLearnerLessonContent(content);
  expect(projected).not.toBeNull();
  const projectedExamples=projectLearnerLessonContent(mappedAlternativeContent)?.blocks.find((block)=>block.type==="examples");
  expect(projectedExamples?.type==="examples"?projectedExamples.items[0]:null).toMatchObject({target:firstAlternativePoint!.point.target_en,alternatives:firstAlternativePoint!.point.accepted_alternatives});
  expect(content).toHaveProperty("authoring.prerequisites");
  expect(projected).not.toHaveProperty("authoring");
  expect(projected!.blocks.find(block=>block.type==="exercise")).not.toHaveProperty("accepted_answers");
  const quickCheck=content.blocks.find((block)=>block.type==="text"&&block.heading==="Quick check");
  expect(quickCheck).toHaveProperty("reference_answer");
  expect(projected!.blocks.find((block)=>block.type==="text"&&block.heading==="Quick check")).not.toHaveProperty("reference_answer");
  expect(evaluateAuthoredExercise(exercises[0],"I'm Rahul.")).toMatchObject({correct:true});
  expect(evaluateAuthoredExercise(exercises[0],"My name Anu")).toMatchObject({correct:false});
 });
 it("rejects missing or non-bilingual Stage 1 teaching points at import schema level",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  const missing=structuredClone(raw);
  delete missing.items[0].body.teaching_points;
  expect(stageOneSeedSchema.safeParse(missing).success).toBe(false);
  const noVocabulary=structuredClone(raw);
  delete noVocabulary.items[0].body.vocabulary;
  expect(stageOneSeedSchema.safeParse(noVocabulary).success).toBe(false);
  const untranslated=structuredClone(raw);
  untranslated.items[0].body.teaching_points[0].prompt_ml="Please say your name.";
  expect(stageOneSeedSchema.safeParse(untranslated).success).toBe(false);
  const noMalayalamNote=structuredClone(raw);
  noMalayalamNote.items[0].body.teaching_points[0].note_ml="Use this sentence pattern.";
  expect(stageOneSeedSchema.safeParse(noMalayalamNote).success).toBe(false);
  const untranslatedVocabulary=structuredClone(raw);
  untranslatedVocabulary.items[0].body.vocabulary[0].example_ml="My name is Anu.";
  expect(stageOneSeedSchema.safeParse(untranslatedVocabulary).success).toBe(false);
  const nonEnglishVocabulary=structuredClone(raw);
  nonEnglishVocabulary.items[0].body.vocabulary[0].example="എന്റെ പേര് അനു ആണ്.";
  expect(stageOneSeedSchema.safeParse(nonEnglishVocabulary).success).toBe(false);
  const noEnglishTarget=structuredClone(raw);
  noEnglishTarget.items[0].body.teaching_points[0].target_en=" ";
  expect(stageOneSeedSchema.safeParse(noEnglishTarget).success).toBe(false);
 });
 it("rejects incomplete editorial records and invalid evidence domains",()=>{
  const invalid={schema_version:"1.0",locale:"ml-IN",language_pair:["ml","en"],content_id:"x",version:"0.1.0",correction_policy:{},items:[{id:"lesson",version:"0.1.0",type:"lesson",title:"Lesson",summary:"Summary",locale:"ml-IN",language_pair:["ml","en"],stage:1,difficulty:"beginner",learning_objectives:["Speak"],prerequisites:[],body:{explanation_ml:"മലയാളം",explanation_en:"English",examples:[{en:"Hello",ml:"നമസ്കാരം"}],guided_practice:[{prompt:"വാ",answers:["Come."],stage_one_domain:"listening_comprehension"}],speaking_prompt:"Speak",speaking_sentence_frame:"I am ...",quick_check:{prompt:"ചോദ്യം",reference_answer:"Answer"}},editorial:{review_status:"pending",reviewer_roles:["educator"]},status:"draft"}]};
  expect(stageOneSeedSchema.safeParse(invalid).success).toBe(false);
 });
 it("canonicalises JSON objects independently of property order",()=>{
  expect(canonicalJson({b:2,a:1})).toBe(canonicalJson({a:1,b:2}));
 });
});
