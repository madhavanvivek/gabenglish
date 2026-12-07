import {describe,expect,it} from "vitest";
import {learnerLessonContentSchema,projectLearnerLessonContent} from "./lesson-content.js";

describe("learner-safe lesson content",()=>{
 it("accepts supported lesson blocks",()=>{
  const content={schema_version:1,blocks:[
   {type:"text",heading:"Today",body:"Introduce yourself."},
   {type:"vocabulary",items:[{term:"hello",meaning:"നമസ്കാരം",example:"Hello, Anu.",example_translation:"ഹലോ, അനു."}]},
   {type:"examples",items:[{target:"My name is Anu.",support:"എന്റെ പേര് അനു എന്നാണ്.",alternatives:["I'm Anu."]}]},
   {type:"exercise",id:"greeting-choice",instruction:"Choose a greeting.",prompt:"You meet someone in the morning.",response_type:"single_choice",options:[{id:"a",label:"Good morning"},{id:"b",label:"Good night"}]}
  ]};
  expect(learnerLessonContentSchema.safeParse(content).success).toBe(true);
  const vocabulary=projectLearnerLessonContent(content)?.blocks.find(block=>block.type==="vocabulary");
  expect(vocabulary?.type==="vocabulary"?vocabulary.items[0]:null).toMatchObject({term:"hello",example:"Hello, Anu.",example_translation:"ഹലോ, അനു."});
  const examples=projectLearnerLessonContent(content)?.blocks.find(block=>block.type==="examples");
  expect(examples).toMatchObject({items:[{target:"My name is Anu.",alternatives:["I'm Anu."]}]});
 });
 it("accepts bilingual listening blocks and strips authoring-only answer keys",()=>{
  const content={schema_version:1,blocks:[{type:"listening",id:"shop-dialogue",title:"At a shop",instruction:"Listen first, then reveal the transcript.",turns:[{speaker:"Assistant",target:"Can I help you?",support:"ഞാൻ സഹായിക്കട്ടേ?"},{speaker:"Customer",target:"I need a notebook.",support:"എനിക്ക് ഒരു നോട്ട്‌ബുക്ക് വേണം."}],comprehension:[{id:"item",prompt:"What does the customer need?",accepted_meanings:["a notebook"]}],speaking_prompt:"Tell the assistant one thing you need.",speaking_sentence_frame:"I need a ___."}]};
  const parsed=learnerLessonContentSchema.safeParse(content);
  expect(parsed.success).toBe(true);
  const projected=projectLearnerLessonContent(content);
  expect(projected?.blocks[0]).toEqual({type:"listening",id:"shop-dialogue",title:"At a shop",instruction:"Listen first, then reveal the transcript.",turns:[{speaker:"Assistant",target:"Can I help you?",support:"ഞാൻ സഹായിക്കട്ടേ?"},{speaker:"Customer",target:"I need a notebook.",support:"എനിക്ക് ഒരു നോട്ട്‌ബുക്ക് വേണം."}],comprehension:[{id:"item",prompt:"What does the customer need?"}],speaking_prompt:"Tell the assistant one thing you need.",speaking_sentence_frame:"I need a ___."});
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
});
