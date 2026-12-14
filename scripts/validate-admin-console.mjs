import {readFile} from "node:fs/promises";
import {Script} from "node:vm";

const html=await readFile(new URL("../apps/admin-console/index.html",import.meta.url),"utf8");
const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].map(match=>match[1]??"").filter(source=>source.trim());
if(scripts.length===0)throw new Error("The administration console has no inline application script.");
if(!html.includes('!ownRoles.includes(review.reviewer_role)||review.status==="approved"'))throw new Error("Approved listening-script sign-offs must not render editable review controls.");
const requiredRecordingUi=[
 'data-tab="recording" data-superadmin',
 'id="recordingView"',
 '/audio/recording-queue',
 '/upload-intent',
 'method:intent.method',
 'body:file',
 'file.size>8*1024*1024',
 '/finalize',
 '/qa-playback',
 '/qa-review',
 'formPreviewReady',
 'audioPlaybackCovered',
 'audio.played.length',
 'form.dataset.previewListened!=="true"',
 'Listen to the complete recording before submitting',
 'type=\\\"submit\\\" disabled>Submit independent QA',
 'learner playback remains disabled'
];
for(const fragment of requiredRecordingUi)if(!html.toLowerCase().includes(fragment.toLowerCase()))throw new Error("Administration console is missing required Stage 1 recording/QA wiring: "+fragment);
for(const [index,source] of scripts.entries())new Script(source,{filename:`admin-console-inline-${index+1}.js`});
process.stdout.write(`Validated ${scripts.length} inline administration-console script(s) and Stage 1 recording/QA workflow wiring.\\n`);
