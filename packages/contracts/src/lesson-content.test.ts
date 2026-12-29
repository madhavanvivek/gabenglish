import {describe,expect,it} from "vitest";
import {learnerLessonContentSchema,projectLearnerLessonContent} from "./lesson-content.js";

describe("learner-safe lesson content",()=>{
 it("accepts supported lesson blocks",()=>{
  const content={schema_version:1,blocks:[
   {type:"text",heading:"Today",body:"Introduce yourself."},
   {type:"vocabulary",items:[{term:"hello",meaning:"നമസ്കാരം",example:"Hello, Anu.",example_translation:"ഹലോ, അനു."}]},
   {type:"examples",items:[{target:"My name is Anu.",support:"എന്റെ പേര് അനു എന്നാണ്.",alternatives:["I'm Anu."]}]},
   {type:"listening",id:"listen-greeting",title:"Listen to a greeting",instruction:"Listen once, then answer the questions.",audio_url:"https://cdn.example.com/greeting.mp3",transcript_policy:"hide_until_first_attempt"},
   {type:"exercise",id:"greeting-choice",instruction:"Choose a greeting.",prompt:"You meet someone in the morning.",response_type:"single_choice",options:[{id:"a",label:"Good morning"},{id:"b",label:"Good night"}]}
  ]};
  expect(learnerLessonContentSchema.safeParse(content).success).toBe(true);
  const vocabulary=projectLearnerLessonContent(content)?.blocks.find(block=>block.type==="vocabulary");
  expect(vocabulary?.type==="vocabulary"?vocabulary.items[0]:null).toMatchObject({term:"hello",example:"Hello, Anu.",example_translation:"ഹലോ, അനു."});
  const examples=projectLearnerLessonContent(content)?.blocks.find(block=>block.type==="examples");
  expect(examples).toMatchObject({items:[{target:"My name is Anu.",alternatives:["I'm Anu."]}]});
 });
 it("projects bilingual speaking tasks as learner-safe Gabroo handoffs",()=>{
  const speaking={type:"speaking",id:"intro-speaking",title:"Speak with Gabroo",instruction:"നിങ്ങളുടെ പേര്, സ്ഥലം, പഠിക്കുന്ന കാര്യം എന്നിവ മലയാളത്തിൽ മനസ്സിലാക്കി ഇംഗ്ലീഷിൽ പറയുക.",prompt:"Tell Gabroo your name and where you are from.",sentence_frame:"My name is ___. I am from ___."};
  const projected=projectLearnerLessonContent({schema_version:1,blocks:[speaking]});
  expect(projected?.blocks[0]).toEqual(speaking);
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[{...speaking,instruction:"Say your name."}]}).success).toBe(false);
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[speaking,{...speaking,title:"Duplicate"}]}).success).toBe(false);
 });
 it("accepts HTTPS listening activities without exposing transcripts or answer keys",()=>{
  const activity={type:"listening",id:"listen-1",title:"At the station",instruction:"Listen and identify the platform.",audio_url:"https://cdn.example.com/station.mp3",transcript_policy:"hide_until_first_attempt",transcript:"Platform number two",correct_option_id:"b"};
  const projected=projectLearnerLessonContent({schema_version:1,blocks:[activity]});
  expect(projected?.blocks[0]).toEqual({type:"listening",id:"listen-1",title:"At the station",instruction:"Listen and identify the platform.",audio_url:"https://cdn.example.com/station.mp3",transcript_policy:"hide_until_first_attempt"});
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[{...activity,audio_url:"http://cdn.example.com/station.mp3"}]}).success).toBe(false);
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
 it("does not expose authoring-only common-error guidance through learner lesson projection",()=>{
  const content={schema_version:1,authoring:{common_error_guidance:[{id:"missing_be_verb",likely_issue:"Possible omitted linking verb",explanation_ml:"മലയാളം വിശദീകരണം",retry_prompt_ml:"വീണ്ടും ശ്രമിക്കൂ",accepted_repairs:["I am from Kerala."]}]},blocks:[{type:"text",heading:"Introductions",body:"Practise a short introduction.",common_error_guidance:[{id:"missing_be_verb",likely_issue:"Possible omitted linking verb"}]}]};
  const projected=projectLearnerLessonContent(content);
  expect(projected).toEqual({schema_version:1,blocks:[{type:"text",heading:"Introductions",body:"Practise a short introduction."}]});
  expect(JSON.stringify(projected)).not.toMatch(/common_error_guidance|likely_issue|accepted_repairs|retry_prompt_ml/);
 });
 it("strips private coaching metadata from every learner block type and nested item",()=>{
  const privateMarker="PRIVATE_TUTOR_COACHING_MUST_NOT_LEAK";
  const commonErrors=[{learner_pattern:privateMarker,correction_en:privateMarker,explanation_ml:privateMarker,retry_prompt_ml:privateMarker}];
  const content={schema_version:1,authoring:{tutor_coaching:{common_errors:commonErrors},common_error_guidance:commonErrors},blocks:[
   {type:"text",heading:"Lesson",body:"Practise.",common_errors:commonErrors},
   {type:"vocabulary",items:[{term:"hello",meaning:"നമസ്കാരം",common_errors:commonErrors}]},
   {type:"examples",items:[{target:"Hello.",support:"ഹലോ.",common_errors:commonErrors}]},
   {type:"speaking",id:"speak-1",title:"Speak",instruction:"നിങ്ങളെ പരിചയപ്പെടുത്തൂ.",prompt:"Introduce yourself.",sentence_frame:"My name is ___.",common_errors:commonErrors},
   {type:"independent_practice",id:"practice-1",title:"Try",prompt_ml:"മൂന്ന് വാക്യങ്ങൾ പറയൂ.",learner_instruction_en:"Say three sentences.",constraints:[],feedback_policy:"Meaning first.",common_errors:commonErrors},
   {type:"spaced_review",id:"review-1",title:"Review",prompt_ml:"വീണ്ടും പറയൂ.",context:"A new context.",common_errors:commonErrors},
   {type:"listening",id:"listen-1",title:"Listen",instruction:"Listen.",audio_url:"https://cdn.example.com/audio.mp3",transcript_policy:"hide_until_first_attempt",common_errors:commonErrors},
   {type:"exercise",id:"exercise-1",instruction:"Choose.",prompt:"Pick one.",response_type:"single_choice",options:[{id:"a",label:"A",common_errors:commonErrors},{id:"b",label:"B"}],common_errors:commonErrors}
  ]};
  const projected=projectLearnerLessonContent(content);
  expect(projected).not.toBeNull();
  expect(projected).not.toHaveProperty("authoring");
  expect(JSON.stringify(projected)).not.toContain(privateMarker);
  expect(JSON.stringify(projected)).not.toMatch(/common_errors|tutor_coaching|common_error_guidance|learner_pattern|correction_en|explanation_ml|retry_prompt_ml/);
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

 it("accepts learner-safe independent practice and keeps it separate from auto-graded exercises",()=>{
  const practice={type:"independent_practice",id:"intro-independent",title:"Try it independently",prompt_ml:"നിങ്ങളെക്കുറിച്ച് മൂന്ന് വാക്യങ്ങൾ ഇംഗ്ലീഷിൽ പറയൂ.",learner_instruction_en:"Without looking at the examples, say three sentences about yourself.",constraints:["Use your own details.","Do not show a model answer before the first attempt."],feedback_policy:"Respond to meaning first and offer at most one useful correction."};
  const projected=projectLearnerLessonContent({schema_version:1,blocks:[practice]});
  expect(projected?.blocks[0]).toEqual(practice);
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[{...practice,prompt_ml:"Say three sentences."}]}).success).toBe(false);
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[practice,{...practice,title:"Duplicate task"}]}).success).toBe(false);
  expect(JSON.stringify(projected)).not.toMatch(/accepted_answers|correct_option_id|assessment_score|expected_evidence/);
 });
 it("strips private coaching notes from learner content and accepts spaced revision without assessment criteria",()=>{
  const practice={type:"independent_practice",id:"intro-independent",title:"Try it independently",prompt_ml:"നിങ്ങളുടെ സ്വദേശം ഇംഗ്ലീഷിൽ പറയൂ.",learner_instruction_en:"Say where you are from.",constraints:["Use your own district."],feedback_policy:"Correct one useful pattern at a time.",common_errors:[{learner_pattern:"I am come from Kozhikode.",correction_en:"I am from Kozhikode.",explanation_ml:"സ്ഥലം പറയാൻ am from ഉപയോഗിക്കുക.",retry_prompt_ml:"നിങ്ങളുടെ ജില്ല ഉപയോഗിച്ച് വീണ്ടും പറയൂ."}],expected_evidence:["communicates_origin"]};
  const review={type:"spaced_review",id:"s1r-01-introductions",title:"Review this later",prompt_ml:"നിങ്ങളുടെ പേര്, സ്ഥലം, പഠിക്കുന്ന കാര്യം എന്നിവ വീണ്ടും പറയൂ.",context:"A short introduction in a different setting.",success_criteria:["Produces three understandable sentences."]};
  const projected=projectLearnerLessonContent({schema_version:1,blocks:[practice,review],authoring:{tutor_coaching:{common_errors:practice.common_errors}}});
  expect(projected?.blocks[0]).toMatchObject({type:"independent_practice"});
  expect(projected?.blocks[0]).not.toHaveProperty("common_errors");
  expect(projected?.blocks[1]).toMatchObject({type:"spaced_review",context:"A short introduction in a different setting."});
  expect(JSON.stringify(projected)).not.toMatch(/expected_evidence|success_criteria|common_errors|correction_en|tutor_coaching/);
  expect(learnerLessonContentSchema.safeParse({schema_version:1,blocks:[{...review,prompt_ml:"Revise this later."}]}).success).toBe(false);
 });


});