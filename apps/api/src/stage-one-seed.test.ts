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
 it("keeps accepted translations natural and faithful to the Malayalam prompt",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  const seed=stageOneSeedSchema.parse(raw);
  const lesson=(id:string)=>seed.items.find(item=>item.id===id)!;
  const exercise=(id:string,prompt:string)=>lesson(id).body.guided_practice.find(item=>item.prompt===prompt)!;
  const teachingPoint=(id:string,prompt:string)=>lesson(id).body.teaching_points.find(item=>item.prompt_ml===prompt)!;
  expect(exercise("ml-en.stage1.food-and-drinks","എനിക്ക് ചായ ഇഷ്ടമാണ്.").accepted_answers).toEqual(["I like tea.","I enjoy tea."]);
  expect(teachingPoint("ml-en.stage1.food-and-drinks","എനിക്ക് ചായ ഇഷ്ടമാണ്.").accepted_alternatives).toEqual(["I enjoy tea."]);
  expect(exercise("ml-en.stage1.opinions-and-reasons","എനിക്ക് ഈ പാട്ട് ഇഷ്ടമാണ്.").accepted_answers).toEqual(["I like this song.","I enjoy this song."]);
  expect(teachingPoint("ml-en.stage1.opinions-and-reasons","എനിക്ക് ഈ പാട്ട് ഇഷ്ടമാണ്.").accepted_alternatives).toEqual(["I enjoy this song."]);
  expect(exercise("ml-en.stage1.ask-about-lost-item","നിങ്ങൾ എന്റെ ബാഗ് കണ്ടിരുന്നോ?").accepted_answers).toEqual(["Have you seen my bag?"]);
  expect(teachingPoint("ml-en.stage1.ask-about-lost-item","നിങ്ങൾ എന്റെ ബാഗ് കണ്ടിരുന്നോ?").accepted_alternatives).toEqual([]);
 });
 it("maps the complete starter pack into learner content while retaining private answer keys",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  const seed=stageOneSeedSchema.parse(raw);
  expect(seed.items).toHaveLength(32);
  expect(seed.items.reduce((sum,item)=>sum+item.body.guided_practice.length,0)).toBe(96);
  const normalizedPrompts=seed.items.flatMap(item=>item.body.guided_practice.map(exercise=>
   exercise.prompt.toLocaleLowerCase().replace(/[\p{P}\p{S}\s]+/gu," ").trim()
  ));
  expect(new Set(normalizedPrompts).size).toBe(normalizedPrompts.length);
  expect(seed.items.every(item=>item.body.guided_practice.every(exercise=>
   /[\u0D00-\u0D7F]/u.test(exercise.prompt)&&exercise.answers.some(answer=>/[A-Za-z]/u.test(answer))
  ))).toBe(true);
  const feelingsLesson=seed.items.find(item=>item.id==="ml-en.stage1.feelings-and-simple-needs");
  expect(feelingsLesson?.body.guided_practice[1]).toMatchObject({
   prompt:"എനിക്ക് വെള്ളം കുടിക്കണം.",
   answers:["I need to drink some water.","I want to drink some water."]
  });
  expect(seed.items.every(item=>item.body.vocabulary.length>=3)).toBe(true);
  expect(seed.items.reduce((sum,item)=>sum+item.body.vocabulary.length,0)).toBe(96);
  expect(new Set(seed.items.map(item=>item.id)).size).toBe(32);
  const ids=new Set(seed.items.map(item=>item.id));
  for(const item of seed.items)for(const prerequisite of item.prerequisites)expect(ids.has(prerequisite)).toBe(true);
  const exerciseIds=seed.items.flatMap(item=>item.body.guided_practice.map((_,index)=>item.id+"-"+index));
  expect(new Set(exerciseIds).size).toBe(96);
  const appointmentLesson=seed.items.find(item=>item.id==="ml-en.stage1.make-appointments");
  expect(appointmentLesson).toMatchObject({title:"Make a simple appointment",prerequisites:["ml-en.stage1.permissions-and-availability","ml-en.stage1.plans-and-invitations"],editorial:{review_status:"pending"},status:"draft"});
  expect(appointmentLesson?.body.guided_practice).toHaveLength(3);
  const restaurantLesson=seed.items.find(item=>item.id==="ml-en.stage1.restaurant-ordering");
  expect(restaurantLesson).toMatchObject({title:"Order food at a restaurant",prerequisites:["ml-en.stage1.food-and-drinks","ml-en.stage1.polite-requests"],editorial:{review_status:"pending"},status:"draft"});
  expect(restaurantLesson?.body.guided_practice).toHaveLength(3);
  const hotelLesson=seed.items.find(item=>item.id==="ml-en.stage1.hotel-check-in");
  expect(hotelLesson).toMatchObject({title:"Check in at a hotel",prerequisites:["ml-en.stage1.plans-and-invitations","ml-en.stage1.polite-requests"],editorial:{review_status:"pending"},status:"draft"});
  expect(hotelLesson?.body.guided_practice).toHaveLength(3);
  const lostItemLesson=seed.items.find(item=>item.id==="ml-en.stage1.ask-about-lost-item");
  expect(lostItemLesson).toMatchObject({title:"Ask about a lost item",prerequisites:["ml-en.stage1.simple-questions","ml-en.stage1.polite-requests"],editorial:{review_status:"pending"},status:"draft"});
  expect(lostItemLesson?.body.guided_practice).toHaveLength(3);
  const busDelayLesson=seed.items.find(item=>item.id==="ml-en.stage1.ask-about-bus-delay");
  expect(busDelayLesson).toMatchObject({title:"Ask about a delayed bus",prerequisites:["ml-en.stage1.transport-and-commuting","ml-en.stage1.simple-questions"],editorial:{review_status:"pending"},status:"draft"});
  expect(busDelayLesson?.body.guided_practice).toHaveLength(3);
  const deliveryLesson=seed.items.find(item=>item.id==="ml-en.stage1.ask-about-delivery");
  expect(deliveryLesson).toMatchObject({title:"Ask about an order delivery",prerequisites:["ml-en.stage1.shopping-and-prices","ml-en.stage1.simple-questions"],editorial:{review_status:"pending"},status:"draft"});
  expect(deliveryLesson?.body.guided_practice).toHaveLength(3);
  const openingHoursLesson=seed.items.find(item=>item.id==="ml-en.stage1.ask-about-opening-hours");
  expect(openingHoursLesson).toMatchObject({title:"Ask about opening hours",prerequisites:["ml-en.stage1.simple-questions","ml-en.stage1.permissions-and-availability"],editorial:{review_status:"pending"},status:"draft"});
  expect(openingHoursLesson?.body.guided_practice).toHaveLength(3);
  const clothingLesson=seed.items.find(item=>item.id==="ml-en.stage1.ask-about-clothing-size-colour");
  expect(clothingLesson).toMatchObject({title:"Ask about clothing sizes and colours",prerequisites:["ml-en.stage1.shopping-and-prices","ml-en.stage1.polite-requests"],editorial:{review_status:"pending"},status:"draft"});
  expect(clothingLesson?.body.guided_practice).toHaveLength(3);
  const paymentLesson=seed.items.find(item=>item.id==="ml-en.stage1.ask-about-payment-methods-receipt");
  expect(paymentLesson).toMatchObject({title:"Ask about payment methods and request a receipt",prerequisites:["ml-en.stage1.shopping-and-prices","ml-en.stage1.polite-requests"],editorial:{review_status:"pending"},status:"draft"});
  expect(paymentLesson?.body.guided_practice).toHaveLength(3);
  const trainLesson=seed.items.find(item=>item.id==="ml-en.stage1.train-ticket-and-platform");
  expect(trainLesson).toMatchObject({title:"Buy a train ticket and find the platform",prerequisites:["ml-en.stage1.transport-and-commuting","ml-en.stage1.shopping-and-prices","ml-en.stage1.polite-requests"],editorial:{review_status:"pending"},status:"draft"});
  expect(trainLesson?.body.guided_practice).toHaveLength(3);
  const problemLesson=seed.items.find(item=>item.id==="ml-en.stage1.report-a-problem");
  expect(problemLesson).toMatchObject({title:"Explain a simple problem and ask for help",prerequisites:["ml-en.stage1.apologies-and-clarification","ml-en.stage1.polite-requests"],editorial:{review_status:"pending"},status:"draft"});
  expect(problemLesson?.body.guided_practice).toHaveLength(3);
  const returnLesson=seed.items.find(item=>item.id==="ml-en.stage1.return-or-exchange-item");
  expect(returnLesson).toMatchObject({title:"Return or exchange an item",prerequisites:["ml-en.stage1.shopping-and-prices","ml-en.stage1.polite-requests"],editorial:{review_status:"pending"},status:"draft"});
  expect(returnLesson?.body.guided_practice).toHaveLength(3);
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
 it("preserves a consistent three-turn lesson shape and every authored answer variant",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  const seed=stageOneSeedSchema.parse(raw);
  for(const item of seed.items){
   expect(item.body.examples, item.id+" examples").toHaveLength(3);
   expect(item.body.guided_practice, item.id+" guided practice").toHaveLength(3);
   expect(item.body.vocabulary, item.id+" vocabulary").toHaveLength(3);
   const mapped=mapStageOneSeedItem(item);
   const exercises=mapped.blocks.filter(block=>block.type==="exercise");
   expect(exercises, item.id+" mapped exercises").toHaveLength(3);
   item.body.guided_practice.forEach((source,index)=>{
    const mappedExercise=exercises[index];
    const normalizedPrompt=source.prompt.toLocaleLowerCase().replace(/[\\p{P}\\p{S}\\s]+/gu," ").trim();
    const matchingTeachingPoint=item.body.teaching_points.find(point=>
     point.prompt_ml.toLocaleLowerCase().replace(/[\\p{P}\\p{S}\\s]+/gu," ").trim()===normalizedPrompt
    );
    const expected=[...new Set([
     ...source.answers,
     ...(source.accepted_answers??[]),
     ...(matchingTeachingPoint?[matchingTeachingPoint.target_en,...matchingTeachingPoint.accepted_alternatives]:[])
    ])];
    expect(mappedExercise?.type==="exercise"?mappedExercise.accepted_answers:[]).toEqual(expected);
   });
  }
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
 it("rejects non-bilingual examples, explanations, and speaking prompts",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  const untranslatedExample=structuredClone(raw);
  untranslatedExample.items[0].body.examples[0].ml="My name is Anu.";
  expect(stageOneSeedSchema.safeParse(untranslatedExample).success).toBe(false);
  const nonEnglishExample=structuredClone(raw);
  nonEnglishExample.items[0].body.examples[0].en="എന്റെ പേര് അനു ആണ്.";
  expect(stageOneSeedSchema.safeParse(nonEnglishExample).success).toBe(false);
  const untranslatedExplanation=structuredClone(raw);
  untranslatedExplanation.items[0].body.explanation_ml="Use from to describe your origin.";
  expect(stageOneSeedSchema.safeParse(untranslatedExplanation).success).toBe(false);
  const nonEnglishExplanation=structuredClone(raw);
  nonEnglishExplanation.items[0].body.explanation_en="സ്വദേശം പറയാൻ ഉപയോഗിക്കാം.";
  expect(stageOneSeedSchema.safeParse(nonEnglishExplanation).success).toBe(false);
  const nonMalayalamSpeakingPrompt=structuredClone(raw);
  nonMalayalamSpeakingPrompt.items[0].body.speaking_prompt="123 !!!";
  expect(stageOneSeedSchema.safeParse(nonMalayalamSpeakingPrompt).success).toBe(false);
  const nonEnglishSpeakingFrame=structuredClone(raw);
  nonEnglishSpeakingFrame.items[0].body.speaking_sentence_frame="നിങ്ങളുടെ പേര് പറയൂ.";
  expect(stageOneSeedSchema.safeParse(nonEnglishSpeakingFrame).success).toBe(false);
 });
 it("rejects incomplete editorial records and invalid evidence domains",()=>{
  const invalid={schema_version:"1.0",locale:"ml-IN",language_pair:["ml","en"],content_id:"x",version:"0.1.0",correction_policy:{},items:[{id:"lesson",version:"0.1.0",type:"lesson",title:"Lesson",summary:"Summary",locale:"ml-IN",language_pair:["ml","en"],stage:1,difficulty:"beginner",learning_objectives:["Speak"],prerequisites:[],body:{explanation_ml:"മലയാളം",explanation_en:"English",examples:[{en:"Hello",ml:"നമസ്കാരം"}],guided_practice:[{prompt:"വാ",answers:["Come."],stage_one_domain:"listening_comprehension"}],speaking_prompt:"Speak",speaking_sentence_frame:"I am ...",quick_check:{prompt:"ചോദ്യം",reference_answer:"Answer"}},editorial:{review_status:"pending",reviewer_roles:["educator"]},status:"draft"}]};
  expect(stageOneSeedSchema.safeParse(invalid).success).toBe(false);
 });
 it("rejects unknown, self-referential, duplicate, and cyclic prerequisites",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  const unknown=structuredClone(raw);
  unknown.items[1].prerequisites=["ml-en.stage1.not-a-real-lesson"];
  expect(stageOneSeedSchema.safeParse(unknown).error?.issues.some(issue=>issue.message==="unknown prerequisite: ml-en.stage1.not-a-real-lesson")).toBe(true);
  const self=structuredClone(raw);
  self.items[0].prerequisites=[self.items[0].id];
  expect(stageOneSeedSchema.safeParse(self).error?.issues.some(issue=>issue.message==="a lesson cannot require itself")).toBe(true);
  const duplicate=structuredClone(raw);
  duplicate.items[1].prerequisites=[duplicate.items[0].id,duplicate.items[0].id];
  expect(stageOneSeedSchema.safeParse(duplicate).error?.issues.some(issue=>issue.message==="duplicate prerequisite: "+duplicate.items[0].id)).toBe(true);
  const cycle=structuredClone(raw);
  cycle.items[0].prerequisites=[cycle.items[1].id];
  expect(stageOneSeedSchema.safeParse(cycle).error?.issues.some(issue=>issue.message.startsWith("prerequisite cycle detected"))).toBe(true);
  const duplicateLesson=structuredClone(raw);
  duplicateLesson.items[1].id=duplicateLesson.items[0].id;
  expect(stageOneSeedSchema.safeParse(duplicateLesson).error?.issues.some(issue=>issue.message==="duplicate lesson id: "+duplicateLesson.items[0].id)).toBe(true);
 });
 it("accepts the existing acyclic prerequisite graph",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  expect(stageOneSeedSchema.safeParse(raw).success).toBe(true);
 });
 it("canonicalises JSON objects independently of property order",()=>{
  expect(canonicalJson({b:2,a:1})).toBe(canonicalJson({a:1,b:2}));
 });
});
