import {readFile} from "node:fs/promises";
import {join} from "node:path";

const root=process.cwd();
const readJson=async path=>JSON.parse(await readFile(join(root,path),"utf8"));
const seed=await readJson("content/seed/ml-en-stage1-starter-pack.json");
const batch=await readJson("content/editorial/stage-one-enrichment-batch-11.json");
const register=await readJson("content/review/stage-one-review-register.json");
const proposals=await readFile(join(root,"content/editorial/stage-one-new-lesson-proposals-33-35.md"),"utf8");
const supplementalProposals=await readFile(join(root,"content/editorial/stage-one-batch-11-lesson-proposals.md"),"utf8");
const scripts=await readJson("content/seed/stage-one-listening-script-pack.json");

const expected=[
 {id:"ml-en.stage1.ask-about-a-course",prerequisites:["ml-en.stage1.work-and-study","ml-en.stage1.simple-questions","ml-en.stage1.polite-requests"]},
 {id:"ml-en.stage1.ask-about-an-event",prerequisites:["ml-en.stage1.simple-questions","ml-en.stage1.asking-directions","ml-en.stage1.plans-and-invitations"]},
 {id:"ml-en.stage1.explain-a-simple-process",prerequisites:["ml-en.stage1.daily-routine","ml-en.stage1.work-and-study","ml-en.stage1.opinions-and-reasons"]}
];
const errors=[];


const authoringPack=await readJson("content/editorial/stage-one-lessons-33-35-authoring-pack.json");
if(authoringPack.status!=="draft" || authoringPack.import_policy!=="do_not_import_until_editorial_approval_and_schema_integration") errors.push("Authoring pack must remain draft-only and blocked from import.");
if(authoringPack.lessons.length!==3 || authoringPack.listening_scripts.length!==3) errors.push("Authoring pack must contain exactly three lessons and three paired listening scripts.");
const authoringIds=new Set(authoringPack.lessons.map(item=>item.id));
const scriptIds=new Set(authoringPack.listening_scripts.map(item=>item.lesson_id));
for(const lesson of authoringPack.lessons){
 if(!expected.some(item=>item.id===lesson.id)) errors.push("Unexpected lesson in authoring pack: "+lesson.id);
 if(lesson.status!=="draft" || lesson.editorial?.review_status!=="pending") errors.push(lesson.id+" must remain draft with pending editorial review.");
 const expectedLesson=expected.find(item=>item.id===lesson.id);
 if(expectedLesson && JSON.stringify(lesson.prerequisites)!==JSON.stringify(expectedLesson.prerequisites)) errors.push(lesson.id+" prerequisites do not match the reviewed proposal specification.");
 if(!Array.isArray(lesson.learning_objectives)||lesson.learning_objectives.length<2) errors.push(lesson.id+" needs at least two observable learning objectives.");
 for(const field of ["title","summary","prerequisites","learning_objectives","body"]) if(!lesson[field]) errors.push(lesson.id+" is missing required lesson field "+field+".");
 for(const field of ["teaching_goal","explanation_en","explanation_ml","examples","guided_practice","speaking_prompt","speaking_sentence_frame","speaking_completion_evidence","quick_check","teaching_points","vocabulary"]) if(!lesson.body?.[field]) errors.push(lesson.id+" is missing body field "+field+".");
 if(!scriptIds.has(lesson.id)) errors.push(lesson.id+" has no paired listening script.");
}
for(const script of authoringPack.listening_scripts){
 if(!authoringIds.has(script.lesson_id)) errors.push(script.id+" references a lesson outside the authoring pack.");
 if(script.audio_status!=="script_only") errors.push(script.id+" must remain script_only.");
 if(!Array.isArray(script.turns)||script.turns.length<4) errors.push(script.id+" needs at least four dialogue turns.");
 if(!Array.isArray(script.checks)||script.checks.length<2) errors.push(script.id+" needs at least two comprehension checks.");
 if(!Array.isArray(script.turns) || script.turns.some(turn=>!turn.speaker?.trim() || !turn.text?.trim())) errors.push(script.id+" contains an incomplete dialogue turn.");
 if(!Array.isArray(script.checks) || script.checks.some(check=>!check.prompt_ml?.trim() || !check.evidence_tag?.trim() || !Array.isArray(check.choices) || check.choices.length<2 || !check.choices.some(choice=>choice.id===check.correct_option_id))) errors.push(script.id+" contains an incomplete or invalid comprehension check.");
 if(script.transcript_policy!=="hide_until_first_attempt") errors.push(script.id+" must keep the transcript hidden until the first attempt.");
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
