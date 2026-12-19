import {readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";

const args=process.argv.slice(2);
if(args[0]==="--")args.shift();
const values=new Map();
const flags=new Set(["--kind","--id","--role","--out"]);
for(let index=0;index<args.length;index++){
 const flag=args[index];
 if(flag==="--help"){console.log("Usage: pnpm stage1:review-packet -- --kind lesson|listening_script --id ITEM_ID --role ROLE [--out FILE]");process.exit(0);}
 if(!flags.has(flag)||values.has(flag.slice(2)))throw new Error(`Unknown or duplicate option: ${flag}`);
 if(!args[index+1]||args[index+1].startsWith("--"))throw new Error(`Expected a value after ${flag}.`);
 values.set(flag.slice(2),args[++index]);
}
const kind=values.get("kind");
const id=values.get("id");
const role=values.get("role");
const roles={
 lesson:{
  kerala_malayalam_editor:"Check Malayalam explanations, prompts, translations, register, regional naturalness and learner-friendly phrasing. Flag literal translations, awkward Kerala usage, dialect ambiguity and meaning drift.",
  english_language_editor:"Check grammar, naturalness, usage, register, examples and acceptable alternative answers. Distinguish grammatical correctness from stylistic preference.",
  learning_designer:"Check observable objectives, prerequisite fit, progression, cognitive load, practice opportunities, feedback quality and assessment fairness."
 },
 listening_script:{
  audio_qa:"Check each slow-clear and natural-paced recording against the approved script: exact wording, complete turns, intelligibility, speaker consistency, pronunciation, pacing, clipping, noise, silence, level balance and playback on target devices. Record objective evidence for each profile; do not infer audio approval from a script-only asset.",
  kerala_malayalam_editor:"Check every Malayalam comprehension prompt and learner-facing instruction for clarity, naturalness and unambiguous meaning.",
  english_language_editor:"Check spoken dialogue for natural everyday English, pragmatic intent, pronunciation-sensitive contrasts and beginner-level suitability.",
  listening_assessment_designer:"Check that each question is answerable from the spoken turns, evidence tags identify the right turn, distractors are plausible but unambiguous, and answer keys are correct."
 }
};
if(!roles[kind])throw new Error("--kind must be lesson or listening_script.");
if(!roles[kind][role])throw new Error(`Role ${role} is not a required review role for ${kind}.`);
const root=process.cwd();
const readJson=path=>JSON.parse(readFileSync(resolve(root,path),"utf8"));
const pack=kind==="lesson"?readJson("content/seed/ml-en-stage1-starter-pack.json"):readJson("content/seed/stage-one-listening-script-pack.json");
const item=(kind==="lesson"?pack.items:pack.audio_assets).find(entry=>entry.id===id);
if(!item)throw new Error(`Unknown ${kind} ID: ${id}`);
const register=readJson("content/review/stage-one-review-register.json");
const review=(kind==="lesson"?register.lesson_reviews:register.listening_reviews).find(entry=>entry.id===id);
if(!review)throw new Error(`No review-register entry exists for ${id}.`);
const lines=[];
const add=(heading,value)=>{if(value===undefined||value===null||value==="")return;lines.push(`### ${heading}`,String(value),"");};
const bullets=(heading,items,render=value=>String(value))=>{if(!Array.isArray(items)||!items.length)return;lines.push(`### ${heading}`,...items.map((value,index)=>`- ${render(value,index)}`),"");};
const code=(value)=>"```json\n"+JSON.stringify(value,null,2)+"\n```";
lines.push("# Gabenglish Stage 1 editorial review packet","",`- **Item:** ${item.title}` ,`- **ID:** ${item.id}`,`- **Type:** ${kind}`,`- **Reviewer role:** ${role}`,`- **Current item status:** ${review.status}`,`- **Current role status:** ${review.reviewers?.[role]?.status??"missing"}`,"","> Review aid only. This packet does not approve content or make it learner-visible. Record decisions in the review register using the named reviewer identity and a timestamp.","","## Review brief",roles[kind][role],"");
if(kind==="lesson"){
 add("Summary",item.summary);
 bullets("Learning objectives",item.learning_objectives);
 bullets("Prerequisites",item.prerequisites);
 const body=item.body??{};
 add("Teaching goal",body.teaching_goal);
 add("English explanation",body.explanation_en);
 add("Malayalam explanation",body.explanation_ml);
 bullets("Bilingual examples",body.examples,value=>`**EN:** ${value.en}  \n  **ML:** ${value.ml}`);
 bullets("Guided practice",body.guided_practice,value=>`**Prompt:** ${value.prompt}  \n  **Accepted answers:** ${(value.accepted_answers??value.answers??[]).join(" / ")}  \n  **Hint:** ${value.hint??""}  \n  **Feedback:** ${value.feedback??""}`);
 bullets("Teaching points",body.teaching_points,value=>`**ML prompt:** ${value.prompt_ml}  \n  **Target:** ${value.target_en}  \n  **Alternatives:** ${(value.accepted_alternatives??[]).join(" / ")}  \n  **Note:** ${value.note_ml}`);
 bullets("Vocabulary",body.vocabulary,value=>`**${value.en}** — ${value.ml}; example: ${value.example} (${value.example_ml})`);
 add("Speaking prompt",body.speaking_prompt);
 add("Speaking prompt (Malayalam)",body.speaking_prompt_ml);
 add("Speaking sentence frame",body.speaking_sentence_frame);
 add("Speaking completion evidence",code(body.speaking_completion_evidence));
 add("Quick check",code(body.quick_check));
 add("Existing accepted alternatives",code(item.accepted_alternatives));
}else{
 add("Purpose",item.purpose);
 add("Speaker / delivery notes",item.speaker_notes);
 bullets("Dialogue (read in order)",item.turns,value=>`**${value.speaker}:** “${value.text}”`);
 if(role==="audio_qa"){
  const manifest=readJson("content/review/stage-one-listening-recording-manifest.json");
  const slots=manifest.assets.filter(asset=>asset.listening_script_id===id).sort((a,b)=>a.profile.localeCompare(b.profile));
  add("Recording manifest status",manifest.status);
  lines.push("### Recording assets");
  for(const profile of ["slow_clear","natural_paced"]){
   const asset=slots.find(entry=>entry.profile===profile);
   lines.push(`#### ${profile}`);
   if(!asset){lines.push("- No recording slot is registered for this profile.","");continue;}
   lines.push(
    `- **Slot status:** ${asset.status}`,
    `- **QA status:** ${asset.qa_status}`,
    `- **Audio asset:** ${asset.audio_file??"Not registered"}`,
    `- **Duration (ms):** ${asset.duration_ms??"Not recorded"}`,
    `- **SHA-256:** ${asset.checksum_sha256??"Not recorded"}`,
    `- **Recorded by:** ${asset.recorded_by??"Not recorded"}`,
    `- **Recorded at:** ${asset.recorded_at??"Not recorded"}`,
    `- **QA reviewer:** ${asset.qa_reviewer??"Not assigned"}`,
    `- **QA reviewed at:** ${asset.qa_reviewed_at??"Not reviewed"}`,
    ""
   );
   if(Array.isArray(asset.qa_notes)&&asset.qa_notes.length){
    lines.push("**Prior QA notes:**",...asset.qa_notes.map(note=>`- ${note.text} (${note.reviewer}, ${note.reviewed_at})`),"");
   }
  }
  lines.push("The asset references above are supplied for reviewer access; verify that each recording matches this exact script version before recording a decision.","");
 }else{
  const includeAnswerKeys=role==="listening_assessment_designer";
  bullets(includeAnswerKeys?"Listening questions, answer keys and evidence":"Listening questions and choices",item.checks,value=>{
   const choices=(value.choices??[]).map(choice=>`${choice.id}. ${choice.label}`).join(" · ");
   const answerEvidence=includeAnswerKeys?`  \n  **Key:** ${value.correct_option_id}; **evidence:** ${value.evidence_tag}`:"";
   return `**${value.id}:** ${value.prompt_ml}  \n  ${choices}${answerEvidence}`;
  });
 }
 bullets("Production notes (for editorial context only)",item.production_notes);
 add("Transcript policy",item.transcript_policy);
 add("Audio status",item.audio_status);
}
lines.push("## Reviewer checklist",...(
 kind==="lesson"?
 ["Is the objective observable and matched by the activities?","Are Malayalam explanations idiomatic, accurate and suitable for the intended learner?","Are English examples natural and level-appropriate?","Are valid alternatives represented without over-restricting correct answers?","Does feedback explain one useful correction and invite a retry?","Is the practice progression coherent and fair?"]:
 role==="audio_qa"?["Are both slow-clear and natural-paced audio files present and linked to this exact script version?","Does every spoken word match the approved script, with no omissions, additions or paraphrase?","Are all speaker turns complete, intelligible and correctly attributed?","Are pronunciation, numbers, names and contrastive details clearly distinguishable at normal playback volume?","Are pacing, pauses and speaker consistency appropriate for beginner listening?","Are clipping, distortion, background noise, abrupt cuts and excessive silence absent?","Has playback been checked on representative Android devices and headphones/speakers?","Are the audio file identifiers, duration, format and QA evidence recorded without exposing the transcript before the first attempt?"]:
 ["Does the dialogue sound like a plausible everyday interaction?","Is each Malayalam question clear and unambiguous?","Can every answer be justified from a specific spoken turn?","Are distractors plausible without introducing a second correct answer?","Are numbers, names and contrastive details distinguishable when spoken?","Would slow-clear and natural-paced recordings preserve the same wording and meaning?"]
).map(text=>`- [ ] ${text}`),"","## Findings and decision","Record actionable findings with severity, exact location, suggested correction and reviewer identity. Do not mark approved unless every required role has completed its own review.","","## Register update","Use the repository review recorder after completing the review:","","```bash",`pnpm stage1:record-review -- --kind ${kind} --id ${id} --role ${role} --status in_review --reviewer "REVIEWER NAME"`,"```","",'To request changes, include `--status changes_requested --notes "specific finding and proposed correction"`. To approve, use `--status approved` only after all checks for this role pass.',"");
const output=lines.join("\n");
const out=values.get("out");
if(out){writeFileSync(resolve(root,out),output+"\n");console.log(`Wrote editorial review packet: ${out}`);}else console.log(output);
