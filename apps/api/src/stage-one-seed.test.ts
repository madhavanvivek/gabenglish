import {describe,it,expect} from "vitest";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {stageOneSeedSchema,mapStageOneSeedItem,canonicalJson} from "./stage-one-seed.js";
import {stageOneModuleDescription} from "./stage-one-seed-importer.js";
import {buildGabrooLessonRoleplayFocus} from "./gabroo-curriculum.js";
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
  expect(seed.items).toHaveLength(32);
  const describingLesson=seed.items.find(item=>item.id==="ml-en.stage1.describing-people-and-things");
  expect(describingLesson?.body.quick_check.reference_answer).toBe("My phone is new and black.");
  expect(describingLesson?.body.quick_check.prompt).toContain("എന്റെ ഫോൺ");
  expect(describingLesson?.body.quick_check.accepted_answers).toContain("My mobile phone is new and black.");
  expect(seed.items.reduce((sum,item)=>sum+item.body.guided_practice.length,0)).toBe(106);
  expect(seed.items.every(item=>item.body.vocabulary.length>=3)).toBe(true);
  expect(seed.items.every(item=>/[ഀ-ൿ]/u.test(item.body.speaking_prompt_ml))).toBe(true);
  expect(seed.items.every(item=>item.body.speaking_prompt_ml.length<=500)).toBe(true);
  expect(new Set(seed.items.map(item=>item.body.speaking_prompt_ml.trim())).size).toBe(32);
  expect(seed.items.every(item=>/[A-Za-z]/u.test(item.body.speaking_prompt)&&!/[ഀ-ൿ]/u.test(item.body.speaking_prompt))).toBe(true);
  expect(seed.items.every(item=>item.body.speaking_prompt.trim().length>0&&item.body.speaking_prompt.length<=500)).toBe(true);
  expect(new Set(seed.items.map(item=>item.body.speaking_prompt.trim())).size).toBe(32);
  expect(seed.items.every(item=>item.body.speaking_sentence_frame.trim().length>0)).toBe(true);
  const yesterdayLesson=seed.items.find(item=>item.id==="ml-en.stage1.yesterday-and-past");
  const mappedYesterday=mapStageOneSeedItem(yesterdayLesson!);
  expect(mappedYesterday.authoring.speaking_completion_evidence).toEqual(["describes_three_activities_from_yesterday","uses_simple_past_tense_for_each_activity","sequences_yesterdays_activities_clearly"]);
  expect(projectLearnerLessonContent(mappedYesterday)).not.toHaveProperty("authoring");
  expect(yesterdayLesson?.body.speaking_prompt).toContain("three simple things");
  expect(yesterdayLesson?.body.speaking_sentence_frame).toContain("After that");
  expect(yesterdayLesson?.body.speaking_completion_evidence).toEqual(["describes_three_activities_from_yesterday","uses_simple_past_tense_for_each_activity","sequences_yesterdays_activities_clearly"]);
  expect(yesterdayLesson?.body.quick_check.reference_answer).toContain("First,");
  expect(yesterdayLesson?.body.quick_check.reference_answer).toContain("Then");
  expect(yesterdayLesson?.body.quick_check.reference_answer).toContain("After that");
  expect(yesterdayLesson?.body.quick_check.accepted_answers?.length).toBeGreaterThan(0);
  const permissionLesson=seed.items.find(item=>item.id==="ml-en.stage1.permissions-and-availability");
  expect(permissionLesson?.body.quick_check.reference_answer).toContain("If not");
  expect(permissionLesson?.body.quick_check.reference_answer).toContain("tomorrow");
  const appointmentLesson=seed.items.find(item=>item.id==="ml-en.stage1.make-appointments");
  expect(appointmentLesson?.body.quick_check.reference_answer).toContain("Which days and times");
  expect(appointmentLesson?.body.quick_check.reference_answer).toContain("Could I book");
  expect(appointmentLesson?.body.quick_check.reference_answer).toContain("Could I change");
  const paymentLesson=seed.items.find(item=>item.id==="ml-en.stage1.ask-about-payment-methods-receipt");
  expect(paymentLesson?.body.quick_check.reference_answer).toContain("pay in cash");
  expect(paymentLesson?.body.quick_check.reference_answer).toContain("receipt");
  const restaurantLesson=seed.items.find(item=>item.id==="ml-en.stage1.restaurant-ordering");
  expect(restaurantLesson?.body.quick_check.reference_answer).toContain("a cup of tea");
  const simpleQuestions=seed.items.find(item=>item.id==="ml-en.stage1.simple-questions");
  expect(simpleQuestions?.body.quick_check.reference_answer).toContain("How much is this book?");
  const foodLesson=seed.items.find(item=>item.id==="ml-en.stage1.food-and-drinks");
  expect(foodLesson?.body.quick_check.reference_answer).toContain("I do not eat fish.");
  const feelingsLesson=seed.items.find(item=>item.id==="ml-en.stage1.feelings-and-simple-needs");
  expect(feelingsLesson?.body.quick_check.reference_answer).toContain("Could I get some rest");
  const plansLesson=seed.items.find(item=>item.id==="ml-en.stage1.plans-and-invitations");
  expect(plansLesson?.body.quick_check.reference_answer).toContain("Would you like to come with us?");
  const transportLesson=seed.items.find(item=>item.id==="ml-en.stage1.transport-and-commuting");
  expect(transportLesson?.body.quick_check.reference_answer).toContain("Where is the bus stop?");
  expect(transportLesson?.body.quick_check.reference_answer).toContain("It takes half an hour");
  expect(transportLesson?.body.quick_check.prompt).toContain("അരമണിക്കൂർ");
  const workStudy=seed.items.find(item=>item.id==="ml-en.stage1.work-and-study");
  expect(workStudy?.body.quick_check.reference_answer).toContain("I help customers and answer phone calls.");
  const phoneLesson=seed.items.find(item=>item.id==="ml-en.stage1.phone-and-messages");
  expect(phoneLesson?.body.quick_check.reference_answer).toContain("Please wait a moment.");
  const permissionLesson=seed.items.find(item=>item.id==="ml-en.stage1.permissions-and-availability");
  expect(permissionLesson?.body.quick_check.reference_answer).toContain("Are you available to meet this evening?");
  const introductions=seed.items.find(item=>item.id==="ml-en.stage1.introductions");
  expect(introductions?.body.quick_check.reference_answer).toContain("I am learning English.");
  const dailyRoutine=seed.items.find(item=>item.id==="ml-en.stage1.daily-routine");
  expect(dailyRoutine?.body.quick_check.reference_answer).toContain("I go for a walk in the morning.");
  const politeRequests=seed.items.find(item=>item.id==="ml-en.stage1.polite-requests");
  expect(politeRequests?.body.quick_check.reference_answer).toContain("Could you say that again");
  const describingObjects=seed.items.find(item=>item.id==="ml-en.stage1.describing-people-and-things");
  expect(describingObjects?.body.quick_check.reference_answer).toContain("My phone is new and black.");
  const apologies=seed.items.find(item=>item.id==="ml-en.stage1.apologies-and-clarification");
  expect(apologies?.body.quick_check.reference_answer).toContain("Do you mean this book?");
  const problem=seed.items.find(item=>item.id==="ml-en.stage1.report-a-problem");
  expect(problem?.body.quick_check.reference_answer).toContain("My laptop is not working.");
  const openingHours=seed.items.find(item=>item.id==="ml-en.stage1.ask-about-opening-hours");
  expect(openingHours?.body.quick_check.reference_answer).toContain("What time do you close?");
  const directions=seed.items.find(item=>item.id==="ml-en.stage1.asking-directions");
  expect(directions?.body.quick_check.reference_answer).toContain("Go straight.");
  const places=seed.items.find(item=>item.id==="ml-en.stage1.places-and-weather");
  expect(places?.body.quick_check.reference_answer).toContain("It is hot today.");
  expect(places?.body.quick_check.reference_answer).toBe("The shop is near my house. It is hot today.");
  expect(places?.body.quick_check.reference_answer).not.toContain("bus stop");
  const opinions=seed.items.find(item=>item.id==="ml-en.stage1.opinions-and-reasons");
  expect(opinions?.body.quick_check.reference_answer).toContain("because it is interesting.");
  const appointments=seed.items.find(item=>item.id==="ml-en.stage1.make-appointments");
  expect(appointments?.body.quick_check.reference_answer).toContain("Could you give me another time");
  const restaurant=seed.items.find(item=>item.id==="ml-en.stage1.restaurant-ordering");
  expect(restaurant?.body.quick_check.reference_answer).toContain("Could I have the bill");
  const hotel=seed.items.find(item=>item.id==="ml-en.stage1.hotel-check-in");
  expect(hotel?.body.quick_check.reference_answer).toContain("Is Wi-Fi available in the room?");
  const lostItem=seed.items.find(item=>item.id==="ml-en.stage1.ask-about-lost-item");
  expect(lostItem?.body.quick_check.reference_answer).toContain("I last had them in the car.");
  const busDelay=seed.items.find(item=>item.id==="ml-en.stage1.ask-about-bus-delay");
  expect(busDelay?.body.quick_check.reference_answer).toContain("Is the bus delayed?");
  const delivery=seed.items.find(item=>item.id==="ml-en.stage1.ask-about-delivery");
  expect(delivery?.body.quick_check.reference_answer).toContain("I am still waiting for my order.");
  const clothing=seed.items.find(item=>item.id==="ml-en.stage1.ask-about-clothing-size-colour");
  expect(clothing?.body.quick_check.reference_answer).toContain("Do you have it in blue?");
  const train=seed.items.find(item=>item.id==="ml-en.stage1.train-ticket-and-platform");
  expect(train?.body.quick_check.reference_answer).toContain("How much is a ticket to Kannur?");
  const familyLesson=seed.items.find(item=>item.id==="ml-en.stage1.family-and-people");
  expect(familyLesson?.body.examples).toHaveLength(3);
  expect(familyLesson?.body.examples.some(example=>example.en==="This is my sister."&&example.ml==="ഇത് എന്റെ സഹോദരിയാണ്.")).toBe(true);
  expect(familyLesson?.body.guided_practice).toHaveLength(3);
  expect(familyLesson?.body.guided_practice[2]?.answers).toContain("My mother is a teacher.");
  expect(familyLesson?.body.vocabulary).toHaveLength(4);
  expect(familyLesson?.learning_objectives.join(" ")).toContain("one simple fact");
  expect(familyLesson?.body.speaking_prompt).toContain("one simple fact");
  expect(familyLesson?.body.speaking_sentence_frame).toContain("is a");
  expect(familyLesson?.body.speaking_completion_evidence).toContain("shares_one_simple_fact_about_a_family_member");
  
  expect(describingLesson?.title).toBe("Describe objects at home");
  expect(describingLesson?.body.speaking_prompt).toContain("object in your home");
  expect(describingLesson?.body.guided_practice[1]).toMatchObject({prompt:"എന്റെ കസേര സുഖകരമാണ്.",answers:["My chair is comfortable."]});
  expect(describingLesson?.body.guided_practice[2]).toMatchObject({prompt:"എന്റെ ഫോൺ പുതിയതും കറുത്തതുമാണ്.",answers:["My phone is new and black."]});
  expect(describingLesson?.body.teaching_points[1]?.target_en).toBe("My phone is new and black.");
  expect(describingLesson?.body.quick_check.reference_answer).toContain("My phone is new and black.");
  expect(describingLesson?.body.quick_check.reference_answer).toContain("This is a small bag.");
  expect(familyLesson?.body.quick_check.reference_answer).toContain("My mother is a teacher.");
  const workStudyLesson=seed.items.find(item=>item.id==="ml-en.stage1.work-and-study");
  expect(workStudyLesson?.learning_objectives.join(" ")).toContain("regular daily responsibilities");
  expect(workStudyLesson?.body.speaking_prompt).toContain("regular daily responsibilities");
  expect(workStudyLesson?.body.speaking_prompt_ml).toContain("ദിവസേനയുള്ള ഉത്തരവാദിത്ത");
  expect(workStudyLesson?.body.speaking_sentence_frame).toContain("I help with");
  expect(workStudyLesson?.body.guided_practice.some(item=>item.answers.includes("I help at home and water the plants."))).toBe(true);
  expect(workStudyLesson?.body.teaching_points.some(item=>item.target_en==="I help at home and water the plants.")).toBe(true);
  const roleplayFocus=seed.items.map(item=>{
   const projected=projectLearnerLessonContent(mapStageOneSeedItem(item));
   expect(projected).not.toBeNull();
   return buildGabrooLessonRoleplayFocus(projected!,"ml_to_en");
  });
  expect(roleplayFocus).toHaveLength(32);
  expect(roleplayFocus.every(focus=>focus.length>0&&focus.length<=3)).toBe(true);
  expect(roleplayFocus.every(focus=>focus.every(phrase=>/[A-Za-z]/u.test(phrase)&&!/[ഀ-ൿ]/u.test(phrase)))).toBe(true);


  expect(seed.items.reduce((sum,item)=>sum+item.body.vocabulary.length,0)).toBe(97);
  expect(new Set(seed.items.map(item=>item.id)).size).toBe(32);
  const ids=new Set(seed.items.map(item=>item.id));
  for(const item of seed.items)for(const prerequisite of item.prerequisites)expect(ids.has(prerequisite)).toBe(true);
  const exerciseIds=seed.items.flatMap(item=>item.body.guided_practice.map((_,index)=>item.id+"-"+index));
  expect(new Set(exerciseIds).size).toBe(106);
  const appointmentLesson=seed.items.find(item=>item.id==="ml-en.stage1.make-appointments");
  expect(appointmentLesson).toMatchObject({title:"Make a simple appointment",prerequisites:["ml-en.stage1.permissions-and-availability","ml-en.stage1.plans-and-invitations"],editorial:{review_status:"pending"},status:"draft"});
  expect(appointmentLesson?.body.guided_practice).toHaveLength(4);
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
  expect(returnLesson?.body.guided_practice).toHaveLength(4);
  expect(seed.items.every(item=>item.editorial.review_status==="pending"&&item.status==="draft")).toBe(true);
  expect(seed.items.every(item=>(item.body.teaching_points?.length??0)>=2)).toBe(true);
  expect(seed.items.every(item=>learnerLessonContentSchema.safeParse(mapStageOneSeedItem(item)).success)).toBe(true);
  expect(seed.items.every(item=>{
   const projected=projectLearnerLessonContent(mapStageOneSeedItem(item));
   return projected?.blocks.some(block=>block.type==="speaking"&&block.instruction===item.body.speaking_prompt_ml);
  })).toBe(true);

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
  const speaking=content.blocks.find((block)=>block.type==="speaking");
  expect(speaking).toMatchObject({type:"speaking",title:"Speak with Gabroo",instruction:seed.items[0].body.speaking_prompt_ml,prompt:seed.items[0].body.speaking_prompt,sentence_frame:seed.items[0].body.speaking_sentence_frame});
  const exercises=content.blocks.filter((block)=>block.type==="exercise");
  expect(exercises).toHaveLength(4);
  expect(exercises[0]).toMatchObject({response_type:"text",accepted_answers:["My name is Rahul.","I'm Rahul."]});
  expect(exercises[3]).toMatchObject({id:"ml-en-stage1-introductions-quick-check",prompt:seed.items[0].body.quick_check.prompt,accepted_answers:[seed.items[0].body.quick_check.reference_answer,"I’m Meera. I’m from Kerala."]});
  const projected=projectLearnerLessonContent(content);
  expect(projected).not.toBeNull();
  const projectedExamples=projectLearnerLessonContent(mappedAlternativeContent)?.blocks.find((block)=>block.type==="examples");
  expect(projectedExamples?.type==="examples"?projectedExamples.items[0]:null).toMatchObject({target:firstAlternativePoint!.point.target_en,alternatives:firstAlternativePoint!.point.accepted_alternatives});
  expect(content).toHaveProperty("authoring.prerequisites");
  expect(projected).not.toHaveProperty("authoring");
  expect(projected!.blocks.find(block=>block.type==="speaking")).toMatchObject({instruction:seed.items[0].body.speaking_prompt_ml,prompt:seed.items[0].body.speaking_prompt,sentence_frame:seed.items[0].body.speaking_sentence_frame});
  expect(projected!.blocks.find(block=>block.type==="exercise")).not.toHaveProperty("accepted_answers");
  expect(projected!.blocks.filter(block=>block.type==="exercise")).toHaveLength(4);
  expect(projected!.blocks.find(block=>block.type==="exercise"&&block.id==="ml-en-stage1-introductions-quick-check")).not.toHaveProperty("accepted_answers");
  const quickCheck=content.blocks.find((block)=>block.type==="text"&&block.heading==="Quick check");
  expect(quickCheck).toHaveProperty("reference_answer");
  expect(projected!.blocks.find((block)=>block.type==="text"&&block.heading==="Quick check")).not.toHaveProperty("reference_answer");
  expect(evaluateAuthoredExercise(exercises[0],"I'm Rahul.")).toMatchObject({correct:true});
  expect(evaluateAuthoredExercise(exercises[0],"My name Anu")).toMatchObject({correct:false});
  expect(evaluateAuthoredExercise(exercises[3],seed.items[0].body.quick_check.reference_answer)).toMatchObject({correct:true});
  expect(evaluateAuthoredExercise(exercises[3],"I’m Meera. I’m from Kerala.")).toMatchObject({correct:true});
  expect(evaluateAuthoredExercise(exercises[3],seed.items[0].body.quick_check.reference_answer.toLocaleLowerCase("en").replace(/[.!?]+$/u,""))).toMatchObject({correct:true});
  expect(evaluateAuthoredExercise(exercises[3],"An unrelated answer")).toMatchObject({correct:false});
  const allQuickCheckIds:string[]=[];
  const allMappedExerciseIds:string[]=[];
  for(const item of seed.items){
   const mapped=mapStageOneSeedItem(item);
   const mappedExercises=mapped.blocks.filter(block=>block.type==="exercise");
   allMappedExerciseIds.push(...mappedExercises.map(block=>block.id));
   expect(item.body.quick_check.reference_answer).toMatch(/[A-Za-z]/u);
   const quickCheckExercise=mapped.blocks.find(block=>block.type==="exercise"&&block.id===item.id.replace(/[^a-z0-9_-]/gi,"-")+"-quick-check");
   expect(quickCheckExercise).toMatchObject({type:"exercise",instruction:"നൽകിയിരിക്കുന്ന വാചകം വായിച്ച് ഇംഗ്ലീഷിൽ ഉത്തരം ടൈപ്പ് ചെയ്യൂ.",prompt:item.body.quick_check.prompt,accepted_answers:[item.body.quick_check.reference_answer,...(item.body.quick_check.accepted_answers??[])]});
   const quickCheckId=quickCheckExercise?.id;
   expect(quickCheckId).toBeDefined();
   if(!quickCheckId)throw new Error("Stage 1 quick-check exercise ID is missing.");
   allQuickCheckIds.push(quickCheckId);
   const learner=projectLearnerLessonContent(mapped);
   const learnerQuickCheck=learner?.blocks.find(block=>block.type==="exercise"&&block.id===quickCheckId);
   expect(learnerQuickCheck).not.toHaveProperty("accepted_answers");
   for(const acceptedAnswer of [item.body.quick_check.reference_answer,...(item.body.quick_check.accepted_answers??[])]){
    expect(evaluateAuthoredExercise(quickCheckExercise!,acceptedAnswer)).toMatchObject({correct:true});
   }
  }
  expect(allQuickCheckIds).toHaveLength(32);
  expect(new Set(allQuickCheckIds).size).toBe(32);
  expect(allMappedExerciseIds).toHaveLength(138);
  expect(new Set(allMappedExerciseIds).size).toBe(138);
 });
 it("requires unique machine-readable speaking completion evidence tags",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  const duplicate=structuredClone(raw);duplicate.items[0].body.speaking_completion_evidence[1]=duplicate.items[0].body.speaking_completion_evidence[0];
  expect(stageOneSeedSchema.safeParse(duplicate).success).toBe(false);
  const malformed=structuredClone(raw);malformed.items[0].body.speaking_completion_evidence[0]="Not a machine tag";
  expect(stageOneSeedSchema.safeParse(malformed).success).toBe(false);
  const missing=structuredClone(raw);delete missing.items[0].body.speaking_completion_evidence;
  expect(stageOneSeedSchema.safeParse(missing).success).toBe(false);
 });
 it("requires a distinct Malayalam speaking instruction in the Stage 1 seed",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  const missing=structuredClone(raw);delete missing.items[0].body.speaking_prompt_ml;
  expect(stageOneSeedSchema.safeParse(missing).success).toBe(false);
  const untranslated=structuredClone(raw);untranslated.items[0].body.speaking_prompt_ml="Tell me your name.";
  expect(stageOneSeedSchema.safeParse(untranslated).success).toBe(false);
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
 it("keeps guided-practice accepted answers distinct from primary answers and each other",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  const seed=stageOneSeedSchema.parse(raw);
  const normalise=(value:string)=>value.normalize("NFKC").trim().toLocaleLowerCase("en").replace(/\s+/gu," ");
  for(const lesson of seed.items)for(const practice of lesson.body.guided_practice){
   const primary=new Set(practice.answers.map(normalise));
   const accepted=practice.accepted_answers??[];
   const normalized=accepted.map(normalise);
   expect(normalized.every(answer=>!primary.has(answer)),lesson.id+" accepted answers must add alternatives").toBe(true);
   expect(new Set(normalized).size,lesson.id+" accepted answers must be unique").toBe(normalized.length);
  }
 });
 it("rejects duplicate quick-check alternatives after answer normalisation",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  const duplicate=structuredClone(raw);duplicate.items[0].body.quick_check.accepted_answers=["my name is meera. i am from kerala. i am learning english!!!"];
  expect(stageOneSeedSchema.safeParse(duplicate).success).toBe(false);
 });
 it("rejects Malayalam-script quick-check answer keys",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  const invalidReference=structuredClone(raw);invalidReference.items[0].body.quick_check.reference_answer="മലയാളം";
  expect(stageOneSeedSchema.safeParse(invalidReference).success).toBe(false);
  const invalidAlternative=structuredClone(raw);invalidAlternative.items[0].body.quick_check.accepted_answers=["മലയാളം"];
  expect(stageOneSeedSchema.safeParse(invalidAlternative).success).toBe(false);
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

describe("Stage 1 bilingual example language validation",()=>{
 it("rejects an example without English-script target text",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  raw.items[0].body.examples[0].en="എന്റെ പേര് അനു ആണ്.";
  const result=stageOneSeedSchema.safeParse(raw);
  expect(result.success).toBe(false);
  expect(result.error?.issues.some(issue=>issue.message==="must contain an English example")).toBe(true);
 });
 it("rejects an example translation without Malayalam-script text",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  raw.items[0].body.examples[0].ml="My name is Anu.";
  const result=stageOneSeedSchema.safeParse(raw);
  expect(result.success).toBe(false);
  expect(result.error?.issues.some(issue=>issue.message==="must contain a Malayalam example translation")).toBe(true);
 });
});

describe("Stage 1 guided-practice language direction",()=>{
 it("rejects a guided prompt without Malayalam-script learner text",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  raw.items[0].body.guided_practice[0].prompt="My name is Rahul.";
  const result=stageOneSeedSchema.safeParse(raw);
  expect(result.success).toBe(false);
  expect(result.error?.issues.some(issue=>issue.message==="must contain a Malayalam-script learner prompt")).toBe(true);
 });
 it("rejects a guided answer without English-script target text",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  raw.items[0].body.guided_practice[0].answers=["എന്റെ പേര് രാഹുൽ ആണ്."];
  const result=stageOneSeedSchema.safeParse(raw);
  expect(result.success).toBe(false);
  expect(result.error?.issues.some(issue=>issue.message==="must contain an English reference answer")).toBe(true);
 });
});

describe("Stage 1 teaching alternative language validation",()=>{
 it("rejects a teaching alternative without English-script target text",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  raw.items[0].body.teaching_points[0].accepted_alternatives=["ഞാൻ അനു ആണ്."];
  const result=stageOneSeedSchema.safeParse(raw);
  expect(result.success).toBe(false);
  expect(result.error?.issues.some(issue=>issue.message==="must contain an English accepted alternative")).toBe(true);
 });
});

describe("Stage 1 within-lesson practice variety",()=>{
 it("keeps learner prompts, teaching prompts, and vocabulary terms unique within each lesson",async()=>{
  const raw=JSON.parse(await readFile(resolve(process.cwd(),"../../content/seed/ml-en-stage1-starter-pack.json"),"utf8"));
  const seed=stageOneSeedSchema.parse(raw);
  const normalise=(value:string)=>value.normalize("NFKC").trim().toLocaleLowerCase("en").replace(/\s+/gu," ");
  for(const lesson of seed.items){
   const guidedPrompts=lesson.body.guided_practice.map(item=>normalise(item.prompt));
   const teachingPrompts=lesson.body.teaching_points.map(item=>normalise(item.prompt_ml));
   const vocabularyTerms=lesson.body.vocabulary.map(item=>normalise(item.en));
   expect(new Set(guidedPrompts).size,lesson.id+" guided prompts").toBe(guidedPrompts.length);
   expect(new Set(teachingPrompts).size,lesson.id+" teaching prompts").toBe(teachingPrompts.length);
   expect(new Set(vocabularyTerms).size,lesson.id+" vocabulary terms").toBe(vocabularyTerms.length);
  }
 });
});
