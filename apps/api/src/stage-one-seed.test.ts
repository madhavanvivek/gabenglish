import {describe,it,expect} from "vitest";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {stageOneSeedSchema,mapStageOneSeedItem,canonicalJson} from "./stage-one-seed.js";
import {stageOneModuleDescription} from "./stage-one-seed-importer.js";
import {learnerLessonContentSchema,projectLearnerLessonContent,evaluateAuthoredExercise} from "@gabenglish/contracts";

describe("Stage 1 seed import mapping",()=>{
 it("describes the module from the imported lesson count without stale fixed totals",()=>{
  expect(stageOneModuleDescription(20)).toBe("20 beginner lessons for everyday communication");
  expect(stageOneModuleDescription(5)).toBe("5 beginner lessons for everyday communication");
  expect(()=>stageOneModuleDescription(0)).toThrow("at least one lesson");
  expect(()=>stageOneModuleDescription(1.5)).toThrow("at least one lesson");
 });
 it("maps the complete starter pack into learner content while retaining private answer keys",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  const seed=stageOneSeedSchema.parse(raw);
  expect(seed.items).toHaveLength(20);
  expect(seed.items.reduce((sum,item)=>sum+item.body.guided_practice.length,0)).toBe(60);
  expect(seed.items.every(item=>item.body.vocabulary.length>=3)).toBe(true);
  expect(seed.items.reduce((sum,item)=>sum+item.body.vocabulary.length,0)).toBe(60);
  expect(new Set(seed.items.map(item=>item.id)).size).toBe(20);
  const ids=new Set(seed.items.map(item=>item.id));
  for(const item of seed.items)for(const prerequisite of item.prerequisites)expect(ids.has(prerequisite)).toBe(true);
  const exerciseIds=seed.items.flatMap(item=>item.body.guided_practice.map((_,index)=>item.id+"-"+index));
  expect(new Set(exerciseIds).size).toBe(60);
  expect(seed.items.every(item=>item.editorial.review_status==="pending"&&item.status==="draft")).toBe(true);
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
  expect(vocabulary?.type==="vocabulary"?vocabulary.items[0]:null).toMatchObject({term:"name",meaning:"പേര്",example:"My name is Anu."});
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
  const untranslated=structuredClone(raw);
  untranslated.items[0].body.teaching_points[0].prompt_ml="Please say your name.";
  expect(stageOneSeedSchema.safeParse(untranslated).success).toBe(false);
  const noMalayalamNote=structuredClone(raw);
  noMalayalamNote.items[0].body.teaching_points[0].note_ml="Use this sentence pattern.";
  expect(stageOneSeedSchema.safeParse(noMalayalamNote).success).toBe(false);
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
