import {readFile} from "node:fs/promises";
import {runInNewContext,Script} from "node:vm";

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
const playbackCoverageSource=scripts.map(source=>{const start=source.indexOf("function audioPlaybackCovered(audio){");if(start<0)return null;const end=source.indexOf("\\n}",start);return end<0?null:source.slice(start,end+2);}).find(Boolean);
if(!playbackCoverageSource)throw new Error("Administration console is missing the full-playback coverage guard.");
const audioPlaybackCovered=runInNewContext(`(${playbackCoverageSource})`);
const audioFixture=(ranges,duration=10,ended=true)=>({
 duration,ended,
 played:{length:ranges.length,start:index=>ranges[index][0],end:index=>ranges[index][1]}
});
for(const [label,audio,expected] of [
 ["complete playback",audioFixture([[0,10]]),true],
 ["contiguous playback segments",audioFixture([[0,4.5],[4.5,10]]),true],
 ["incomplete ending",audioFixture([[0,9.1]]),false],
 ["skipped segment",audioFixture([[0,4],[5,10]]),false],
 ["not ended",audioFixture([[0,10]],10,false),false],
 ["unknown duration",audioFixture([[0,10]],Number.NaN),false]
]){
 if(audioPlaybackCovered(audio)!==expected)throw new Error("Full-playback coverage regression: "+label);
}
process.stdout.write(`Validated ${scripts.length} inline administration-console script(s), Stage 1 recording/QA wiring, and six full-playback coverage cases.\\n`);
