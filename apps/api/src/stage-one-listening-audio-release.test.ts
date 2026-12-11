import {describe,expect,it,vi} from "vitest";
import {createStageOneApprovedPlaybackGrant,createStageOneAudioReleaseRepository,createStageOneRecordingUploadIntent,finalizeStageOneRecordingUpload,StageOneAudioReleaseError,type StageOneAudioReleaseAsset,type StageOneAudioReleaseRepository,type StageOneAudioRecordingRepository} from "./stage-one-listening-audio-release.js";
import type {StageOneListeningAudioStorage} from "./stage-one-listening-audio-storage.js";
const now=Date.parse("2026-12-09T04:00:00.000Z");
const asset:StageOneAudioReleaseAsset={listening_script_id:"ml-en.stage1.listen.shop",profile:"slow_clear",status:"qa_approved",storage_backend:"s3_compatible",object_key:"stage-one/shop/slow_clear.m4a",content_type:"audio/mp4",size_bytes:48231,checksum_sha256:"a".repeat(64),duration_ms:4200,recording_revision:1};
function setup(overrides:Partial<StageOneAudioReleaseAsset>={},objectOverrides:Record<string,unknown>={}){
 const repository:StageOneAudioReleaseRepository={getAsset:vi.fn(async()=>({...asset,...overrides}))};
 const storage:StageOneListeningAudioStorage={
  backendId:"s3_compatible",
  createUploadIntent:vi.fn(async(input)=>({objectKey:input.objectKey,url:"https://private.example.test/upload?sig=temp",method:"PUT" as const,headers:{"content-type":input.contentType,"if-none-match":"*"},expiresAt:"2026-12-09T04:05:00.000Z"})),
  inspectObject:vi.fn(async()=>({objectKey:asset.object_key!,contentType:asset.content_type!,sizeBytes:48231,checksumSha256:asset.checksum_sha256!,durationMs:4200,...objectOverrides})),
  createPlaybackGrant:vi.fn(async()=>({url:"https://private.example.test/play?sig=temp",expiresAt:"2026-12-09T04:02:00.000Z"}))
 };
 return {repository,storage};
}
describe("Stage 1 recording upload-intent gate",()=>{
 it("creates a short-lived create-only upload intent with a server-derived key",async()=>{
  const deps=setup({status:"ready_to_record",storage_backend:null,object_key:null});
  const result=await createStageOneRecordingUploadIntent({...deps,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now});
  expect(result.backendId).toBe("s3_compatible");
  expect(result.intent).toMatchObject({objectKey:"stage-one/ml-en.stage1.listen.shop/slow_clear/revision-1.m4a",method:"PUT",headers:{"content-type":"audio/mp4","if-none-match":"*"}});
  expect(deps.storage.createUploadIntent).toHaveBeenCalledWith({objectKey:"stage-one/ml-en.stage1.listen.shop/slow_clear/revision-1.m4a",contentType:"audio/mp4",maxBytes:8*1024*1024,expiresInSeconds:300,writeOnce:true});
 });
 it("rejects invalid recording revisions before creating an upload intent",async()=>{
  for(const revision of [0,-1,1.5,Number.MAX_SAFE_INTEGER+1,Number.NaN]){
   const deps=setup({status:"ready_to_record",storage_backend:null,object_key:null,recording_revision:revision});
   await expect(createStageOneRecordingUploadIntent({...deps,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now})).rejects.toMatchObject({code:"ASSET_NOT_RECORDABLE"});
   expect(deps.storage.createUploadIntent).not.toHaveBeenCalled();
  }
 });
 it("blocks pending editorial slots and backend mismatches before contacting storage",async()=>{
  const pending=setup({status:"blocked_pending_script_approval"});
  await expect(createStageOneRecordingUploadIntent({...pending,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now})).rejects.toMatchObject({code:"ASSET_NOT_RECORDABLE"});
  expect(pending.storage.createUploadIntent).not.toHaveBeenCalled();
  const mismatch=setup({status:"ready_to_record",storage_backend:"cloudflare_r2",object_key:null});
  await expect(createStageOneRecordingUploadIntent({...mismatch,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now})).rejects.toMatchObject({code:"STORAGE_BACKEND_MISMATCH"});
  expect(mismatch.storage.createUploadIntent).not.toHaveBeenCalled();
  const occupied=setup({status:"ready_to_record",storage_backend:"s3_compatible",object_key:"stage-one/existing-object.m4a"});
  await expect(createStageOneRecordingUploadIntent({...occupied,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now})).rejects.toMatchObject({code:"ASSET_NOT_RECORDABLE"});
  expect(occupied.storage.createUploadIntent).not.toHaveBeenCalled();
 });
 it("rejects malformed backend identifiers, unsafe script IDs and unsafe provider upload intents",async()=>{
  const badBackend=setup({status:"ready_to_record",storage_backend:null,object_key:null});Object.defineProperty(badBackend.storage,"backendId",{value:"Invalid Backend"});
  await expect(createStageOneRecordingUploadIntent({...badBackend,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now})).rejects.toMatchObject({code:"STORAGE_BACKEND_MISMATCH"});
  const badId=setup({status:"ready_to_record",storage_backend:null,object_key:null});
  await expect(createStageOneRecordingUploadIntent({...badId,listeningScriptId:"../unsafe",profile:"slow_clear",now})).rejects.toMatchObject({code:"ASSET_NOT_RECORDABLE"});
  const badIntent=setup({status:"ready_to_record",storage_backend:null,object_key:null});
  badIntent.storage.createUploadIntent=vi.fn(async(input)=>({objectKey:input.objectKey,url:"http://untrusted.example.test/upload",method:"PUT" as const,headers:{"content-type":input.contentType,"if-none-match":"*"},expiresAt:"2026-12-09T04:05:00.000Z"}));
  await expect(createStageOneRecordingUploadIntent({...badIntent,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now})).rejects.toMatchObject({code:"UPLOAD_INTENT_INVALID"});
  const overwriteable=setup({status:"ready_to_record",storage_backend:null,object_key:null});
  overwriteable.storage.createUploadIntent=vi.fn(async(input)=>({objectKey:input.objectKey,url:"https://storage.example.test/upload",method:"PUT" as const,headers:{"content-type":input.contentType},expiresAt:"2026-12-09T04:05:00.000Z"}));
  await expect(createStageOneRecordingUploadIntent({...overwriteable,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now})).rejects.toMatchObject({code:"UPLOAD_INTENT_INVALID"});
 });
});
describe("Stage 1 recording upload finalisation",()=>{
 function finalSetup(overrides:Partial<StageOneAudioReleaseAsset>={},metadataOverrides:Record<string,unknown>={}){
  const deps=setup({status:"ready_to_record",storage_backend:null,object_key:null,...overrides},metadataOverrides);
  deps.storage.inspectObject=vi.fn(async()=>({objectKey:"stage-one/ml-en.stage1.listen.shop/slow_clear/revision-1.m4a",contentType:"audio/mp4",sizeBytes:48231,checksumSha256:"a".repeat(64),durationMs:4200,...metadataOverrides}));
  const saveVerifiedRecording=vi.fn(async()=>true);
  const repository:StageOneAudioRecordingRepository={...deps.repository,saveVerifiedRecording};
  return {...deps,repository,saveVerifiedRecording};
 }
 it("persists only metadata independently inspected from stored bytes",async()=>{
  const deps=finalSetup();
  const result=await finalizeStageOneRecordingUpload({repository:deps.repository,storage:deps.storage,listeningScriptId:asset.listening_script_id,profile:"slow_clear",recordedBy:"speaker-01",uploadedByAdminAccountId:"00000000-0000-4000-8000-000000000101",requestId:"request-01"});
  expect(deps.storage.inspectObject).toHaveBeenCalledWith("stage-one/ml-en.stage1.listen.shop/slow_clear/revision-1.m4a");
  expect(deps.saveVerifiedRecording).toHaveBeenCalledWith(expect.objectContaining({backendId:"s3_compatible",objectKey:"stage-one/ml-en.stage1.listen.shop/slow_clear/revision-1.m4a",contentType:"audio/mp4",recordingRevision:1,sizeBytes:48231,checksumSha256:"a".repeat(64),durationMs:4200,recordedBy:"speaker-01"}));
  expect(result.durationMs).toBe(4200);
 });
 it("rejects absent, oversized, malformed or duration-less stored audio without persisting",async()=>{
  for(const override of [{sizeBytes:8*1024*1024+1},{checksumSha256:"NOT-A-SHA"},{durationMs:0}]){
   const deps=finalSetup({},override);
   await expect(finalizeStageOneRecordingUpload({repository:deps.repository,storage:deps.storage,listeningScriptId:asset.listening_script_id,profile:"slow_clear",recordedBy:"speaker-01",uploadedByAdminAccountId:"admin",requestId:"request-01"})).rejects.toMatchObject({code:"AUDIO_OBJECT_MISMATCH"});
   expect(deps.saveVerifiedRecording).not.toHaveBeenCalled();
  }
  const missing=finalSetup();missing.storage.inspectObject=vi.fn(async()=>null);
  await expect(finalizeStageOneRecordingUpload({repository:missing.repository,storage:missing.storage,listeningScriptId:asset.listening_script_id,profile:"slow_clear",recordedBy:"speaker-01",uploadedByAdminAccountId:"admin",requestId:"request-01"})).rejects.toMatchObject({code:"AUDIO_OBJECT_MISMATCH"});
  expect(missing.saveVerifiedRecording).not.toHaveBeenCalled();
 });
 it("rejects invalid recording revisions before inspecting or persisting an upload",async()=>{
  for(const revision of [0,-1,1.5,Number.MAX_SAFE_INTEGER+1,Number.NaN]){
   const deps=finalSetup({recording_revision:revision});
   await expect(finalizeStageOneRecordingUpload({repository:deps.repository,storage:deps.storage,listeningScriptId:asset.listening_script_id,profile:"slow_clear",recordedBy:"speaker-01",uploadedByAdminAccountId:"admin",requestId:"request-01"})).rejects.toMatchObject({code:"ASSET_NOT_RECORDABLE"});
   expect(deps.storage.inspectObject).not.toHaveBeenCalled();
   expect(deps.saveVerifiedRecording).not.toHaveBeenCalled();
  }
 });
 it("rejects slots that are not ready and handles concurrent finalisation safely",async()=>{
  const blocked=finalSetup({status:"blocked_pending_script_approval"});
  await expect(finalizeStageOneRecordingUpload({repository:blocked.repository,storage:blocked.storage,listeningScriptId:asset.listening_script_id,profile:"slow_clear",recordedBy:"speaker-01",uploadedByAdminAccountId:"admin",requestId:"request-01"})).rejects.toMatchObject({code:"ASSET_NOT_RECORDABLE"});
  expect(blocked.storage.inspectObject).not.toHaveBeenCalled();
  const raced=finalSetup();raced.saveVerifiedRecording.mockResolvedValue(false);
  await expect(finalizeStageOneRecordingUpload({repository:raced.repository,storage:raced.storage,listeningScriptId:asset.listening_script_id,profile:"slow_clear",recordedBy:"speaker-01",uploadedByAdminAccountId:"admin",requestId:"request-01"})).rejects.toMatchObject({code:"UPLOAD_FINALIZATION_CONFLICT"});
 });
});
describe("Stage 1 approved-audio playback release gate",()=>{
 it("issues a short-lived grant only after DB approval and object metadata match",async()=>{
  const deps=setup();
  const grant=await createStageOneApprovedPlaybackGrant({...deps,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now});
  expect(grant.url).toContain("https://");expect(deps.storage.inspectObject).toHaveBeenCalledWith(asset.object_key);expect(deps.storage.createPlaybackGrant).toHaveBeenCalledWith(asset.object_key,120);
 });
 it("rejects missing assets and assets not independently QA-approved",async()=>{
  const missing=setup();missing.repository.getAsset=vi.fn(async()=>undefined);
  await expect(createStageOneApprovedPlaybackGrant({...missing,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now})).rejects.toMatchObject({code:"ASSET_NOT_FOUND"});
  const pending=setup({status:"recorded_pending_qa"});
  await expect(createStageOneApprovedPlaybackGrant({...pending,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now})).rejects.toMatchObject({code:"AUDIO_NOT_QA_APPROVED"});
  expect(pending.storage.inspectObject).not.toHaveBeenCalled();expect(pending.storage.createPlaybackGrant).not.toHaveBeenCalled();
 });
 it("blocks approved playback when the persisted recording revision is invalid",async()=>{
  for(const revision of [0,-1,1.5,Number.MAX_SAFE_INTEGER+1,Number.NaN]){
   const deps=setup({recording_revision:revision});
   await expect(createStageOneApprovedPlaybackGrant({...deps,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now})).rejects.toMatchObject({code:"AUDIO_NOT_QA_APPROVED"});
   expect(deps.storage.inspectObject).not.toHaveBeenCalled();
   expect(deps.storage.createPlaybackGrant).not.toHaveBeenCalled();
  }
 });
 it("rejects backend mismatch and missing or altered objects",async()=>{
  const wrong=setup({storage_backend:"cloudflare_r2"});
  await expect(createStageOneApprovedPlaybackGrant({...wrong,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now})).rejects.toMatchObject({code:"AUDIO_OBJECT_MISMATCH"});
  expect(wrong.storage.inspectObject).not.toHaveBeenCalled();
  const missing=setup();missing.storage.inspectObject=vi.fn(async()=>null);
  await expect(createStageOneApprovedPlaybackGrant({...missing,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now})).rejects.toMatchObject({code:"AUDIO_OBJECT_MISMATCH"});
  const badHash=setup({}, {checksumSha256:"b".repeat(64)});
  await expect(createStageOneApprovedPlaybackGrant({...badHash,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now})).rejects.toMatchObject({code:"AUDIO_OBJECT_MISMATCH"});
  const badSize=setup({}, {sizeBytes:Number(asset.size_bytes)+1});
  await expect(createStageOneApprovedPlaybackGrant({...badSize,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now})).rejects.toMatchObject({code:"AUDIO_OBJECT_MISMATCH"});
  const badDuration=setup({}, {durationMs:4300});
  await expect(createStageOneApprovedPlaybackGrant({...badDuration,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now})).rejects.toMatchObject({code:"AUDIO_OBJECT_MISMATCH"});
 });
 it("rejects unsafe or overlong playback grants returned by storage",async()=>{
  const unsafe=setup();unsafe.storage.createPlaybackGrant=vi.fn(async()=>({url:"http://private.example.test/play",expiresAt:"2026-12-09T04:02:00.000Z"}));
  await expect(createStageOneApprovedPlaybackGrant({...unsafe,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now})).rejects.toBeInstanceOf(StageOneAudioReleaseError);
  const long=setup();long.storage.createPlaybackGrant=vi.fn(async()=>({url:"https://private.example.test/play",expiresAt:"2026-12-09T04:20:00.000Z"}));
  await expect(createStageOneApprovedPlaybackGrant({...long,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now})).rejects.toMatchObject({code:"PLAYBACK_GRANT_INVALID"});
 });
});

describe("Stage 1 recording revision persistence guard",()=>{
 it("updates only the exact recording revision and rolls back a stale finalizer",async()=>{
  for(const rowCount of [1,0]){
   const calls:Array<{sql:string;values:unknown[]}>=[];
   const client={query:vi.fn(async(sql:string,values:unknown[]=[] )=>{
    calls.push({sql,values});
    if(sql.startsWith("UPDATE stage_one_listening_audio_assets SET status='recorded_pending_qa'"))return {rows:rowCount===1?[{listening_script_id:asset.listening_script_id}]:[],rowCount};
    return {rows:[],rowCount:1};
   }),release:vi.fn()};
   const pool={connect:vi.fn(async()=>client)} as never;
   const repository=createStageOneAudioReleaseRepository(pool as any);
   const saved=await repository.saveVerifiedRecording({
    listeningScriptId:asset.listening_script_id,profile:"slow_clear",recordingRevision:7,
    backendId:"s3_compatible",objectKey:"stage-one/ml-en.stage1.listen.shop/slow_clear/revision-7.m4a",
    contentType:"audio/mp4",sizeBytes:48231,checksumSha256:"a".repeat(64),durationMs:4200,
    recordedBy:"speaker-01",uploadedByAdminAccountId:"admin",requestId:"request-01"
   });
   const update=calls.find(call=>call.sql.startsWith("UPDATE stage_one_listening_audio_assets SET status='recorded_pending_qa'"));
   expect(update?.sql).toContain("AND recording_revision=$11");
   expect(update?.values[10]).toBe(7);
   expect(saved).toBe(rowCount===1);
   expect(calls.some(call=>call.sql==="COMMIT")).toBe(rowCount===1);
   expect(calls.some(call=>call.sql==="ROLLBACK")).toBe(rowCount===0);
   expect(client.release).toHaveBeenCalledOnce();
  }
 });
});
