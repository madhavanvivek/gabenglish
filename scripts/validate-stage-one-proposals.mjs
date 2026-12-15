import {readFile} from "node:fs/promises";
import {join} from "node:path";

const root=process.cwd();
const readJson=async path=>JSON.parse(await readFile(join(root,path),"utf8"));
const seed=await readJson("content/seed/ml-en-stage1-starter-pack.json");
const batch=await readJson("content/editorial/stage-one-enrichment-batch-11.json");
const register=await readJson("content/review/stage-one-review-register.json");
const proposals=await readFile(join(root,"content/editorial/stage-one-new-lesson-proposals-33-35.md"),"utf8");
const supplementalProposals=await readFile(join(root,"content/editorial/stage-one-batch-11-lesson-proposals.md"),"utf8");
const recordingBrief=await readFile(join(root,"content/editorial/stage-one-lessons-33-35-recording-preparation.md"),"utf8");
const scripts=await readJson("content/seed/stage-one-listening-script-pack.json");

const expected=[
 {id:"ml-en.stage1.ask-about-a-course",prerequisites:["ml-en.stage1.work-and-study","ml-en.stage1.simple-questions","ml-en.stage1.polite-requests"]},
 {id:"ml-en.stage1.ask-about-an-event",prerequisites:["ml-en.stage1.simple-questions","ml-en.stage1.asking-directions","ml-en.stage1.plans-and-invitations"]},
 {id:"ml-en.stage1.explain-a-simple-process",prerequisites:["ml-en.stage1.daily-routine","ml-en.stage1.work-and-study","ml-en.stage1.opinions-and-reasons"]}
];
const expectedSpeakingEvidence={
 "ml-en.stage1.ask-about-a-course":["expresses_interest_in_a_course","asks_course_start_time","asks_weekly_schedule","asks_how_to_register","asks_for_repetition_politely","confirms_a_heard_course_detail"],
 "ml-en.stage1.ask-about-an-event":["asks_event_venue","asks_event_start_time","checks_ticket_or_entry_fee","checks_registration_requirement","asks_for_directions_to_the_venue","confirms_a_simple_route"],
 "ml-en.stage1.explain-a-simple-process":["orders_three_steps_logically","uses_sequence_words","uses_clear_instruction_forms","adds_relevant_caution_or_reason","verifies_new_copy_before_old_file_deletion"]
};
const expectedIndependentEvidence={
 "ml-en.stage1.ask-about-a-course":["expresses_interest_in_a_course","asks_when_the_course_starts","asks_weekly_class_frequency","asks_how_to_enrol","asks_about_class_format"],
 "ml-en.stage1.ask-about-an-event":["asks_where_an_event_is_held","asks_the_start_time","checks_whether_there_is_an_entry_fee","checks_advance_registration_requirement"],
 "ml-en.stage1.explain-a-simple-process":["orders_three_steps_clearly","uses_imperative_instructions","adds_a_relevant_reason_or_caution"]
};
const errors=[];


const authoringPack=await readJson("content/editorial/stage-one-lessons-33-35-authoring-pack.json");
if(authoringPack.status!=="draft" || authoringPack.import_policy!=="do_not_import_until_editorial_approval_and_schema_integration") errors.push("Authoring pack must remain draft-only and blocked from import.");
if(authoringPack.lessons.length!==3 || authoringPack.listening_scripts.length!==3) errors.push("Authoring pack must contain exactly three lessons and three paired listening scripts.");
const authoringIds=new Set(authoringPack.lessons.map(item=>item.id));
const scriptIds=new Set(authoringPack.listening_scripts.map(item=>item.lesson_id));
const hasMalayalam=value=>typeof value==="string" && /\p{Script=Malayalam}/u.test(value);
const uniqueIds=(items,label)=>{
 const ids=items.map(item=>item.id);
 if(new Set(ids).size!==ids.length) errors.push(label+" contains duplicate IDs.");
};
uniqueIds(authoringPack.lessons,"Authoring lessons");
uniqueIds(authoringPack.listening_scripts,"Authoring listening scripts");
for(const lesson of authoringPack.lessons){
 if(!expected.some(item=>item.id===lesson.id)) errors.push("Unexpected lesson in authoring pack: "+lesson.id);
 if(lesson.status!=="draft" || lesson.editorial?.review_status!=="pending") errors.push(lesson.id+" must remain draft with pending editorial review.");
 const expectedLesson=expected.find(item=>item.id===lesson.id);
 if(expectedLesson && JSON.stringify(lesson.prerequisites)!==JSON.stringify(expectedLesson.prerequisites)) errors.push(lesson.id+" prerequisites do not match the reviewed proposal specification.");
 if(!Array.isArray(lesson.learning_objectives)||lesson.learning_objectives.length<2) errors.push(lesson.id+" needs at least two observable learning objectives.");
 for(const field of ["title","summary","prerequisites","learning_objectives","body"]) if(!lesson[field]) errors.push(lesson.id+" is missing required lesson field "+field+".");
 for(const field of ["teaching_goal","explanation_en","explanation_ml","examples","guided_practice","speaking_prompt","speaking_sentence_frame","speaking_completion_evidence","quick_check","teaching_points","vocabulary"]) if(!lesson.body?.[field]) errors.push(lesson.id+" is missing body field "+field+".");
 const minimums=[["examples",2],["guided_practice",2],["speaking_completion_evidence",2],["teaching_points",2],["vocabulary",3]];
 for(const [field,minimum] of minimums) if(!Array.isArray(lesson.body?.[field]) || lesson.body[field].length<minimum) errors.push(lesson.id+" needs at least "+minimum+" entries in "+field+".");
 const quickCheck=lesson.body?.quick_check;
 if(!quickCheck || typeof quickCheck.prompt!=="string" || !quickCheck.prompt.trim() || typeof quickCheck.reference_answer!=="string" || !quickCheck.reference_answer.trim() || !Array.isArray(quickCheck.accepted_answers) || quickCheck.accepted_answers.length===0 || quickCheck.accepted_answers.some(answer=>typeof answer!=="string"||!answer.trim())) errors.push(lesson.id+" needs a complete quick check with accepted answers.");
 if(typeof quickCheck?.prompt==="string" && quickCheck.prompt.includes("___") && Array.isArray(quickCheck.accepted_answers) && quickCheck.accepted_answers.some(answer=>typeof answer!=="string" || answer.trim().toLowerCase()!==quickCheck.reference_answer?.trim().toLowerCase())) errors.push(lesson.id+" blank-completion quick check must accept the exact missing text only.");
 if(typeof lesson.body?.speaking_prompt!=="string" || !lesson.body.speaking_prompt.trim() || typeof lesson.body?.speaking_sentence_frame!=="string" || !lesson.body.speaking_sentence_frame.trim()) errors.push(lesson.id+" needs a usable speaking prompt and sentence frame.");
 const speakingEvidence=lesson.body?.speaking_completion_evidence;
 const requiredSpeakingEvidence=expectedSpeakingEvidence[lesson.id]??[];
 if(!Array.isArray(speakingEvidence) || new Set(speakingEvidence).size!==speakingEvidence.length || requiredSpeakingEvidence.some(tag=>!speakingEvidence.includes(tag))) errors.push(lesson.id+" speaking completion evidence must contain every lesson-specific objective tag exactly once.");
 if(!hasMalayalam(lesson.body?.explanation_ml)) errors.push(lesson.id+" explanation_ml must contain Malayalam-script text.");
 for(const [index,example] of (lesson.body?.examples??[]).entries()){
  if(!example.en?.trim() || !hasMalayalam(example.ml)) errors.push(lesson.id+" example "+index+" must include English and Malayalam text.");
 }
 for(const [index,practice] of (lesson.body?.guided_practice??[]).entries()){
  if(!hasMalayalam(practice.prompt) || !Array.isArray(practice.accepted_answers) || practice.accepted_answers.length===0 || practice.accepted_answers.some(answer=>typeof answer!=="string"||!answer.trim())) errors.push(lesson.id+" guided practice "+index+" needs a Malayalam prompt and non-empty accepted English answers.");
  if(!Array.isArray(practice.answers) || practice.answers.length===0 || practice.answers.some(answer=>typeof answer!=="string"||!answer.trim())) errors.push(lesson.id+" guided practice "+index+" needs at least one non-empty reference answer.");
  if(typeof practice.hint!=="string" || !practice.hint.trim() || typeof practice.feedback!=="string" || !practice.feedback.trim()) errors.push(lesson.id+" guided practice "+index+" needs a usable hint and feedback.");
 }
 for(const [index,point] of (lesson.body?.teaching_points??[]).entries()){
  if(!hasMalayalam(point.prompt_ml) || !point.target_en?.trim() || !hasMalayalam(point.note_ml)) errors.push(lesson.id+" teaching point "+index+" must contain Malayalam prompt/note and English target.");
  if(!Array.isArray(point.accepted_alternatives) || point.accepted_alternatives.some(answer=>typeof answer!=="string"||!answer.trim())) errors.push(lesson.id+" teaching point "+index+" must define non-empty accepted alternatives when alternatives are supplied.");
 }
 for(const [index,word] of (lesson.body?.vocabulary??[]).entries()){
  if(!word.en?.trim() || !hasMalayalam(word.ml) || !word.example?.trim() || !hasMalayalam(word.example_ml)) errors.push(lesson.id+" vocabulary entry "+index+" must include bilingual term and example.");
 }
 if(!scriptIds.has(lesson.id)) errors.push(lesson.id+" has no paired listening script.");
}
const scriptWordCount=script=>script.turns.reduce((total,turn)=>total+turn.text.trim().split(/\s+/).filter(Boolean).length,0);
let totalDraftWords=0;
for(const lesson of authoringPack.lessons){
 const script=authoringPack.listening_scripts.find(item=>item.lesson_id===lesson.id);
 if(!script)continue;
 const words=scriptWordCount(script);totalDraftWords+=words;
 if(!recordingBrief.includes("| "+lesson.title+" | "+words+" |")) errors.push("Recording brief word count is stale for "+lesson.id+".");
}
if(!recordingBrief.includes("| **Total** | **"+totalDraftWords+"** |")) errors.push("Recording brief total word count is stale.");
for(const script of authoringPack.listening_scripts){
 if(!authoringIds.has(script.lesson_id)) errors.push(script.id+" references a lesson outside the authoring pack.");
 if(script.audio_status!=="script_only") errors.push(script.id+" must remain script_only.");
 if(!Array.isArray(script.turns)||script.turns.length<4) errors.push(script.id+" needs at least four dialogue turns.");
 if(!Array.isArray(script.turns) || script.turns.some(turn=>typeof turn.speaker!=="string" || !turn.speaker.trim() || typeof turn.text!=="string" || !turn.text.trim())) errors.push(script.id+" must have a non-empty speaker and spoken text on every turn.");
 if(!Array.isArray(script.checks) || script.checks.length<2 || script.checks.length>4) errors.push(script.id+" must contain two to four comprehension checks.");
 if(!Array.isArray(script.checks)||script.checks.length<2) errors.push(script.id+" needs at least two comprehension checks.");
 if(!Array.isArray(script.turns) || script.turns.some(turn=>!turn.speaker?.trim() || !turn.text?.trim())) errors.push(script.id+" contains an incomplete dialogue turn.");
 if(!Array.isArray(script.checks) || script.checks.some(check=>!check.prompt_ml?.trim() || !check.evidence_tag?.trim() || !Array.isArray(check.choices) || check.choices.length<2 || !check.choices.some(choice=>choice.id===check.correct_option_id))) errors.push(script.id+" contains an incomplete or invalid comprehension check.");
 if(script.transcript_policy!=="hide_until_first_attempt") errors.push(script.id+" must keep the transcript hidden until the first attempt.");
 if(!Array.isArray(script.playback_profiles) || JSON.stringify([...script.playback_profiles].sort())!==JSON.stringify(["natural_paced","slow_clear"])) errors.push(script.id+" must define slow-clear and natural-paced recording profiles.");
 if(typeof script.speaker_notes!=="string" || script.speaker_notes.trim().length<40) errors.push(script.id+" needs usable speaker direction.");
 if(!Array.isArray(script.production_notes) || script.production_notes.length<3 || script.production_notes.some(note=>typeof note!=="string"||!note.trim())) errors.push(script.id+" needs at least three actionable production notes.");
 uniqueIds(script.checks??[],"Comprehension checks for "+script.id);
 for(const [index,check] of (script.checks??[]).entries()){
  const choiceIds=(check.choices??[]).map(choice=>choice.id);
  if(new Set(choiceIds).size!==choiceIds.length) errors.push(script.id+" check "+index+" contains duplicate choice IDs.");
  const choiceLabels=(check.choices??[]).map(choice=>typeof choice.label==="string"?choice.label.trim().toLowerCase():"");
  if(choiceLabels.some(label=>!label) || new Set(choiceLabels).size!==choiceLabels.length) errors.push(script.id+" check "+index+" must have non-empty, distinct answer choices.");
  if((check.choices??[]).filter(choice=>choice.id===check.correct_option_id).length!==1) errors.push(script.id+" check "+index+" must identify exactly one correct answer.");
  if(!hasMalayalam(check.prompt_ml)) errors.push(script.id+" check "+index+" prompt must contain Malayalam-script text.");
  if(!check.choices?.some(choice=>choice.id===check.correct_option_id)) errors.push(script.id+" check "+index+" correct option does not exist.");
 }
}

const scriptsByLesson=new Map(authoringPack.listening_scripts.map(script=>[script.lesson_id,script]));
if(scriptsByLesson.size!==authoringPack.listening_scripts.length) errors.push("Each proposed lesson must have exactly one paired listening script.");
const scriptExpectations={
 "ml-en.stage1.ask-about-a-course":{
  phrases:["when does the course start","days a week","register"],
  evidence:["identifies_course_start_day","identifies_weekly_class_frequency","identifies_registration_methods"]
 },
 "ml-en.stage1.ask-about-an-event":{
  phrases:["where will it be held","what time does it start","no entry fee","register"],
  evidence:["identifies_event_venue","identifies_event_start_time","identifies_no_entry_fee","checks_advance_registration_requirement"],
  checkCount:4
 },
 "ml-en.stage1.explain-a-simple-process":{
  phrases:["first","next","finally","save","check"],
  evidence:["identifies_first_process_step","identifies_middle_process_step","identifies_final_process_step"]
 }
};
for(const [lessonId,expectation] of Object.entries(scriptExpectations)){
 const script=scriptsByLesson.get(lessonId);
 if(!script){errors.push(lessonId+" is missing its paired listening script.");continue;}
 const dialogue=script.turns.map(turn=>turn.text.toLowerCase()).join(" ");
 for(const phrase of expectation.phrases) if(!dialogue.includes(phrase)) errors.push(script.id+" dialogue does not cover required teaching point: "+phrase+".");
 const evidence=new Set(script.checks.map(check=>check.evidence_tag));
 for(const tag of expectation.evidence) if(!evidence.has(tag)) errors.push(script.id+" is missing comprehension evidence tag: "+tag+".");
 const expectedCheckCount=expectation.checkCount??3;
 if(script.checks.length!==expectedCheckCount) errors.push(script.id+" must have "+expectedCheckCount+" distinct comprehension checks aligned to its lesson objective.");
}
const seedIds=new Set(seed.items.map(item=>item.id));
const batchById=new Map(batch.lessons.map(item=>[item.lesson_id,item]));
const scriptLessonIds=new Set(scripts.audio_assets.map(item=>item.lesson_id));
if(seed.items.length!==32) errors.push("Stage 1 starter seed changed from its 32 approved-scope lesson records; proposal work must not silently extend it.");
if(register.summary.lesson_count!==32 || register.summary.listening_script_count!==33) errors.push("Stage 1 review register counts changed; proposal work must not mutate reviewer coverage.");
for(const proposal of expected){
 if(seedIds.has(proposal.id)) errors.push(proposal.id+" must remain outside the learner seed until editorial approval.");
 const enrichment=batchById.get(proposal.id);
 if(!enrichment) errors.push(proposal.id+" is missing from enrichment batch 11.");
 if(!proposals.includes(proposal.id)) errors.push(proposal.id+" is missing from the lesson proposal document.");
 for(const prerequisite of proposal.prerequisites){
  if(!proposals.includes("`"+prerequisite+"`")) errors.push(proposal.id+" prerequisite "+prerequisite+" is missing from the canonical proposal document.");
  if(!supplementalProposals.includes("`"+prerequisite+"`")) errors.push(proposal.id+" prerequisite "+prerequisite+" is missing from the supplemental proposal document.");
 }
 if(enrichment){
  for(const prerequisite of proposal.prerequisites){
   if(!seedIds.has(prerequisite)) errors.push(proposal.id+" has unknown prerequisite "+prerequisite+".");
  }
  const practice=enrichment.independent_practice;
  if(!practice || typeof practice!=="object" || Array.isArray(practice)){
   errors.push(proposal.id+" independent_practice must be an object.");
  }else{
   if(typeof practice.task_type!=="string" || !/^[a-z][a-z0-9_]{2,63}$/.test(practice.task_type)) errors.push(proposal.id+" independent_practice needs a machine-readable task_type.");
   if(!hasMalayalam(practice.prompt_ml)) errors.push(proposal.id+" independent_practice needs a Malayalam-script prompt.");
   if(typeof practice.learner_instruction_en!=="string" || !practice.learner_instruction_en.trim()) errors.push(proposal.id+" independent_practice needs English learner instructions.");
   if(!Array.isArray(practice.constraints) || practice.constraints.length<2 || practice.constraints.some(value=>typeof value!=="string" || !value.trim())) errors.push(proposal.id+" independent_practice needs at least two non-empty constraints.");
   if(!Array.isArray(practice.expected_evidence) || practice.expected_evidence.length<1 || practice.expected_evidence.length>8 || practice.expected_evidence.some(tag=>typeof tag!=="string" || !/^[a-z][a-z0-9_]{2,63}$/.test(tag)) || new Set(practice.expected_evidence).size!==practice.expected_evidence.length) errors.push(proposal.id+" independent_practice needs 1–8 unique machine-readable evidence tags.");
   if(typeof practice.feedback_policy!=="string" || !practice.feedback_policy.trim()) errors.push(proposal.id+" independent_practice needs a feedback policy.");
   const requiredEvidence=expectedIndependentEvidence[proposal.id]??[];
   if(requiredEvidence.some(tag=>!practice.expected_evidence?.includes(tag))) errors.push(proposal.id+" independent_practice evidence must cover every lesson-specific objective.");
  }
  if(!Array.isArray(enrichment.common_errors) || enrichment.common_errors.length<2 || enrichment.common_errors.length>4 || enrichment.common_errors.some(item=>!item || typeof item.learner_pattern!=="string" || !item.learner_pattern.trim() || typeof item.correction_en!=="string" || !item.correction_en.trim() || !hasMalayalam(item.explanation_ml) || !hasMalayalam(item.retry_prompt_ml))) errors.push(proposal.id+" common_errors must contain 2–4 complete bilingual correction and retry records.");
  const review=enrichment.spaced_review;
  if(!review || !hasMalayalam(review.prompt_ml) || typeof review.context!=="string" || !review.context.trim() || !Array.isArray(review.success_criteria) || review.success_criteria.length<2 || review.success_criteria.some(item=>typeof item!=="string" || !item.trim())) errors.push(proposal.id+" spaced_review needs a Malayalam prompt, fresh context and at least two non-empty success criteria.");
 }
 if(scriptLessonIds.has(proposal.id)) errors.push(proposal.id+" has a listening script in the learner script pack before lesson approval.");
}
if(!proposals.includes("Draft authoring proposals") || !proposals.includes("Do not import or publish")) errors.push("Proposal document must clearly retain draft-only and no-import release gates.");
if(errors.length){
 console.error("Stage 1 proposal guard failed:");
 for(const error of errors) console.error("- "+error);
 process.exitCode=1;
}else{
 console.log("Stage 1 proposal guard passed: 3 proposals are documented, prerequisites exist, and learner seed, listening pack and review-register counts remain unchanged.");
}
