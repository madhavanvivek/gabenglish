import {describe,expect,it} from "vitest";
import {learnerLessonContentSchema,projectLearnerLessonContent} from "./lesson-content.js";

describe("learner-safe lesson content",()=>{
 it("accepts supported lesson blocks",()=>{
  const content={schema_version:1,blocks:[
   {type:"text",heading:"Today",body:"Introduce yourself."},
   {type:"vocabulary",items:[{term:"hello",meaning:"നമസ്കാരം"}]},
   {type:"examples",items:[{target:"My name is Anu.",support:"എന്റെ പേര് അനു എന്നാണ്."}]},
   {type:"exercise",id:"greeting-choice",instruction:"Choose a greeting.",prompt:"You meet someone in the morning.",response_type:"single_choice",options:[{id:"a",label:"Good morning"},{id:"b",label:"Good night"}]}
  ]};
  expect(learnerLessonContentSchema.safeParse(content).success).toBe(true);
 });
 it("supports stable vocabulary IDs while keeping legacy items valid",()=>{
  const legacy={schema_version:1,blocks:[{type:"vocabulary",items:[{term:"hello",meaning:"നമസ്കാരം"}]}]};
  const stable={schema_version:1,blocks:[{type:"vocabulary",items:[{id:"greeting_hello",term:"hello",meaning:"നമസ്കാരം"}]}]};
  const invalid={schema_version:1,blocks:[{type:"vocabulary",items:[{id:"bad id",term:"hello",meaning:"നമസ്കാരം"}]}]};
  expect(learnerLessonContentSchema.safeParse(legacy).success).toBe(true);
  expect(learnerLessonContentSchema.safeParse(stable).success).toBe(true);
  expect(projectLearnerLessonContent(stable)?.blocks[0]).toMatchObject({items:[{id:"greeting_hello"}]});
  expect(learnerLessonContentSchema.safeParse(invalid).success).toBe(false);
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
 it("projects only learner-visible fields and strips authoring answer keys",()=>{
  const content={schema_version:1,blocks:[{type:"exercise",id:"q1",instruction:"Choose",prompt:"Pick one",response_type:"single_choice",options:[{id:"a",label:"A"},{id:"b",label:"B"}],correct_option_id:"a",answer_key:["a"],rubric:{secret:"private"}}]};
  const projected=projectLearnerLessonContent(content);
  expect(projected).toEqual({schema_version:1,blocks:[{type:"exercise",id:"q1",instruction:"Choose",prompt:"Pick one",response_type:"single_choice",options:[{id:"a",label:"A"},{id:"b",label:"B"}]}]});
  expect(projectLearnerLessonContent({schema_version:1,blocks:[]})).toBeNull();
 });
 it("retains learner-safe stage and skill metadata while stripping answer keys",()=>{
  const content={schema_version:1,blocks:[{type:"exercise",id:"grammar-past-tense",stage:3,skill_key:"grammar",instruction:"Choose the correct form.",prompt:"Yesterday I ___ to school.",response_type:"single_choice",options:[{id:"a",label:"go"},{id:"b",label:"went"}],correct_option_id:"b",correct_feedback:"Correct!",incorrect_feedback:"Try again.",accepted_answers:["went"]}]};
  const projected=projectLearnerLessonContent(content);
  expect(projected?.blocks[0]).toMatchObject({type:"exercise",id:"grammar-past-tense",stage:3,skill_key:"grammar"});
  expect(projected?.blocks[0]).not.toHaveProperty("correct_option_id");
  expect(projected?.blocks[0]).not.toHaveProperty("correct_feedback");
  expect(projected?.blocks[0]).not.toHaveProperty("incorrect_feedback");
  expect(projected?.blocks[0]).not.toHaveProperty("accepted_answers");
 });
 it("rejects invalid stage and unknown skill metadata",()=>{
  const base={type:"exercise",id:"metadata-test",instruction:"Try this.",prompt:"Choose.",response_type:"text"};
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[{...base,stage:6}]}).success).toBe(false);
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[{...base,skill_key:"confidence"}]}).success).toBe(false);
 });

});
