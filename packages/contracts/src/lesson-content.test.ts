import {describe,expect,it} from "vitest";
import {learnerLessonContentSchema,projectLearnerLessonContent} from "./lesson-content.js";

describe("learner-safe lesson content",()=>{
 it("accepts supported lesson blocks",()=>{
  const content={schema_version:1,blocks:[
   {type:"text",heading:"Today",body:"Introduce yourself."},
   {type:"vocabulary",items:[{term:"hello",meaning:"നമസ്കാരം",example:"Hello, Anu.",example_translation:"ഹലോ, അനു."}]},
   {type:"examples",items:[{target:"My name is Anu.",support:"എന്റെ പേര് അനു എന്നാണ്.",alternatives:["I'm Anu."]}]},
   {type:"listening",id:"listen-greeting",title:"Listen to a greeting",instruction:"Listen once, then answer the questions.",audio_url:"https://cdn.example.com/greeting.mp3",transcript_policy:"hide_until_first_attempt"},
   {type:"exercise",id:"greeting-choice",instruction:"Choose a greeting.",prompt:"You meet someone in the morning.",response_type:"single_choice",listening_activity_id:"listen-greeting",options:[{id:"a",label:"Good morning"},{id:"b",label:"Good night"}]}
  ]};
  expect(learnerLessonContentSchema.safeParse(content).success).toBe(true);
  const vocabulary=projectLearnerLessonContent(content)?.blocks.find(block=>block.type==="vocabulary");
  expect(vocabulary?.type==="vocabulary"?vocabulary.items[0]:null).toMatchObject({term:"hello",example:"Hello, Anu.",example_translation:"ഹലോ, അനു."});
  const examples=projectLearnerLessonContent(content)?.blocks.find(block=>block.type==="examples");
  expect(examples).toMatchObject({items:[{target:"My name is Anu.",alternatives:["I'm Anu."]}]});
 });
 it("accepts HTTPS listening activities without exposing transcripts or answer keys",()=>{
  const activity={type:"listening",id:"listen-1",title:"At the station",instruction:"Listen and identify the platform.",audio_url:"https://cdn.example.com/station.mp3",transcript_policy:"hide_until_first_attempt",transcript:"Platform number two",correct_option_id:"b"};
  const comprehension={type:"exercise",id:"platform-choice",instruction:"Choose the platform.",prompt:"Which platform was announced?",response_type:"single_choice",listening_activity_id:"listen-1",options:[{id:"a",label:"Platform one"},{id:"b",label:"Platform two"}]};
  const projected=projectLearnerLessonContent({schema_version:1,blocks:[activity,comprehension]});
  expect(projected?.blocks[0]).toEqual({type:"listening",id:"listen-1",title:"At the station",instruction:"Listen and identify the platform.",audio_url:"https://cdn.example.com/station.mp3",transcript_policy:"hide_until_first_attempt"});
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[{...activity,audio_url:"http://cdn.example.com/station.mp3"},comprehension]}).success).toBe(false);
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[activity]}).success).toBe(false);
 });
 it("strips authoring metadata, answer keys and private feedback from learner projections",()=>{
  const content={
   schema_version:1,
   source_content_id:"ml-en.stage1.demo",
   authoring:{
    editorial:{review_status:"pending",reviewer_roles:["English educator"]},
    quick_check_reference_answer:"I am ready."
   },
   blocks:[
    {type:"text",heading:"Quick check",body:"Translate: ഞാൻ തയ്യാറാണ്.",reference_answer:"I am ready."},
    {type:"exercise",id:"ready-1",instruction:"Translate the sentence.",prompt:"ഞാൻ തയ്യാറാണ്.",response_type:"text",
     accepted_answers:["I am ready.","I'm ready."],correct_feedback:"Private positive feedback.",
     incorrect_feedback:"Private hint for a retry.",incorrect_feedback_category:"grammar",stage_one_domain:"sentence_construction"}
   ]
  };
  const projected=projectLearnerLessonContent(content);
  expect(projected).toEqual({
   schema_version:1,
   blocks:[
    {type:"text",heading:"Quick check",body:"Translate: ഞാൻ തയ്യാറാണ്."},
    {type:"exercise",id:"ready-1",instruction:"Translate the sentence.",prompt:"ഞാൻ തയ്യാറാണ്.",response_type:"text"}
   ]
  });
  const serialised=JSON.stringify(projected);
  for(const privateValue of ["I am ready.","review_status","reviewer_roles","accepted_answers","correct_feedback","incorrect_feedback","stage_one_domain","sentence_construction"]){
   expect(serialised).not.toContain(privateValue);
  }
 });
 it("rejects malformed or unsupported content blocks",()=>{
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[{type:"video",url:"https://example.com"}]}).success).toBe(false);
  expect(learnerLessonContentSchema.safeParse({schema_version:2,blocks:[{type:"text",body:"Hello"}]}).success).toBe(false);
 });
 it("requires choice options and rejects options for free-text exercises",()=>{
  const base={type:"exercise",id:"q1",instruction:"Choose",prompt:"Pick one",response_type:"single_choice"};
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[base]}).success).toBe(false);
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[{...base,options:[{id:"a",label:"A"},{id:"b",label:"B"}]}]}).success).toBe(true);
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[{...base,response_type:"text",options:[{id:"a",label:"A"}]}]}).success).toBe(false);
 });
 it("accepts only supported text-exercise Stage 1 evidence domains",()=>{
  const base={type:"exercise",id:"q1",instruction:"Practise",prompt:"Write a sentence",response_type:"text"};
  for(const domain of ["functional_vocabulary","grammar_and_patterns","sentence_construction"]){
   expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[{...base,stage_one_domain:domain}]}).success).toBe(true);
  }
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[{...base,stage_one_domain:"listening_comprehension"}]}).success).toBe(false);
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[{...base,stage_one_domain:"guided_conversation"}]}).success).toBe(false);
 });
 it("projects only learner-visible fields and strips authoring answer keys",()=>{
  const content={schema_version:1,blocks:[{type:"exercise",id:"q1",instruction:"Choose",prompt:"Pick one",response_type:"single_choice",stage_one_domain:"functional_vocabulary",options:[{id:"a",label:"A"},{id:"b",label:"B"}],correct_option_id:"a",answer_key:["a"],rubric:{secret:"private"}}]};
  const projected=projectLearnerLessonContent(content);
  expect(projected).toEqual({schema_version:1,blocks:[{type:"exercise",id:"q1",instruction:"Choose",prompt:"Pick one",response_type:"single_choice",options:[{id:"a",label:"A"},{id:"b",label:"B"}]}]});
  expect(projectLearnerLessonContent({schema_version:1,blocks:[]})).toBeNull();
 });
 it("preserves the safe listening activity association on its comprehension exercise",()=>{
  const content={schema_version:1,blocks:[
   {type:"listening",id:"listen-platform",title:"At the station",instruction:"Listen and answer.",audio_url:"https://cdn.example.com/platform.mp3",transcript_policy:"hide_until_first_attempt",transcript:"Platform two"},
   {type:"exercise",id:"platform-question",instruction:"Choose the answer.",prompt:"Which platform is announced?",response_type:"single_choice",listening_activity_id:"listen-platform",options:[{id:"a",label:"Platform one"},{id:"b",label:"Platform two"}],correct_option_id:"b"}
  ]};
  const projected=projectLearnerLessonContent(content);
  expect(projected?.blocks[1]).toMatchObject({type:"exercise",id:"platform-question",listening_activity_id:"listen-platform"});
  expect(JSON.stringify(projected)).not.toContain("Platform two</transcript>");
  expect(JSON.stringify(projected)).not.toContain("correct_option_id");
 });

 it("rejects orphaned listening exercise references and duplicate block IDs",()=>{
  const exercise={type:"exercise",id:"question-1",instruction:"Choose.",prompt:"What did you hear?",response_type:"single_choice",listening_activity_id:"missing-audio",options:[{id:"a",label:"A"},{id:"b",label:"B"}]};
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[exercise]}).success).toBe(false);
  const listening={type:"listening",id:"listen-1",title:"Listen",instruction:"Listen.",audio_url:"https://cdn.example.com/audio.mp3",transcript_policy:"hide_until_first_attempt"};
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[listening,{...listening,title:"Duplicate"}]}).success).toBe(false);
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[listening,{...exercise,listening_activity_id:"listen-1",response_type:"text",options:undefined}]}).success).toBe(false);
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[{...exercise,listening_activity_id:"listen-1"},listening]}).success).toBe(false);
 });

});