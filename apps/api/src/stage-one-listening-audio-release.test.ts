import {describe,expect,it,vi} from "vitest";
import {
 createStageOneApprovedPlaybackGrant,
 StageOneAudioReleaseError,
 type StageOneAudioReleaseAsset,
 type StageOneAudioReleaseRepository
} from "./stage-one-listening-audio-release.js";
import type {StageOneListeningAudioStorage} from "./stage-one-listening-audio-storage.js";

const now=Date.parse("2026-12-09T04:00:00.000Z");
const asset:StageOneAudioReleaseAsset={
 listening_script_id:"ml-en.stage1.listen.shop",
 profile:"slow_clear",
 status:"qa_approved",
 storage_backend:"s3_compatible",
 object_key:"stage-one/shop/slow-clear.m4a",
 content_type:"audio/mp4",
 size_bytes:48231,
 checksum_sha256:"a".repeat(64)
};
function setup(overrides:Partial<StageOneAudioReleaseAsset>={},objectOverrides:Record<string,unknown>={}){
 const repository:StageOneAudioReleaseRepository={getAsset:vi.fn(async()=>({...asset,...overrides}))};
 const storage:StageOneListeningAudioStorage={
  backendId:"s3_compatible",
  createUploadIntent:vi.fn(),
  inspectObject:vi.fn(async()=>({
   objectKey:asset.object_key!,contentType:asset.content_type!,sizeBytes:48231,
   checksumSha256:asset.checksum_sha256!,...objectOverrides
  })),
  createPlaybackGrant:vi.fn(async()=>({url:"https://private.example.test/play?sig=temp",expiresAt:"2026-12-09T04:02:00.000Z"}))
 };
 return {repository,storage};
}

describe("Stage 1 approved-audio playback release gate",()=>{
 it("issues a short-lived grant only after DB approval and object metadata match",async()=>{
  const deps=setup();
  const grant=await createStageOneApprovedPlaybackGrant({...deps,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now});
  expect(grant.url).toContain("https://");
  expect(deps.storage.inspectObject).toHaveBeenCalledWith(asset.object_key);
  expect(deps.storage.createPlaybackGrant).toHaveBeenCalledWith(asset.object_key,120);
 });
 it("rejects missing assets and assets not independently QA-approved",async()=>{
  const missing=setup();
  missing.repository.getAsset=vi.fn(async()=>undefined);
  await expect(createStageOneApprovedPlaybackGrant({...missing,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now}))
   .rejects.toMatchObject({code:"ASSET_NOT_FOUND"});
  const pending=setup({status:"recorded_pending_qa"});
  await expect(createStageOneApprovedPlaybackGrant({...pending,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now}))
   .rejects.toMatchObject({code:"AUDIO_NOT_QA_APPROVED"});
  expect(pending.storage.inspectObject).not.toHaveBeenCalled();
  expect(pending.storage.createPlaybackGrant).not.toHaveBeenCalled();
 });
 it("rejects an asset whose persisted backend differs from the active adapter",async()=>{
  const wrongBackend=setup({storage_backend:"cloudflare_r2"});
  await expect(createStageOneApprovedPlaybackGrant({...wrongBackend,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now}))
   .rejects.toMatchObject({code:"AUDIO_OBJECT_MISMATCH"});
  expect(wrongBackend.storage.inspectObject).not.toHaveBeenCalled();
  expect(wrongBackend.storage.createPlaybackGrant).not.toHaveBeenCalled();
  const invalidAdapter=setup();
  Object.defineProperty(invalidAdapter.storage,"backendId",{value:"Invalid Backend"});
  await expect(createStageOneApprovedPlaybackGrant({...invalidAdapter,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now}))
   .rejects.toMatchObject({code:"AUDIO_OBJECT_MISMATCH"});
 });
 it("rejects missing objects and mismatched size or checksum",async()=>{
  const missing=setup();
  missing.storage.inspectObject=vi.fn(async()=>null);
  await expect(createStageOneApprovedPlaybackGrant({...missing,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now}))
   .rejects.toMatchObject({code:"AUDIO_OBJECT_MISMATCH"});
  const badHash=setup({}, {checksumSha256:"b".repeat(64)});
  await expect(createStageOneApprovedPlaybackGrant({...badHash,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now}))
   .rejects.toMatchObject({code:"AUDIO_OBJECT_MISMATCH"});
  const badSize=setup({}, {sizeBytes:Number(asset.size_bytes)+1});
  await expect(createStageOneApprovedPlaybackGrant({...badSize,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now}))
   .rejects.toMatchObject({code:"AUDIO_OBJECT_MISMATCH"});
 });
 it("rejects unsafe or overlong playback grants returned by a storage adapter",async()=>{
  const unsafe=setup();
  unsafe.storage.createPlaybackGrant=vi.fn(async()=>({url:"http://private.example.test/play",expiresAt:"2026-12-09T04:02:00.000Z"}));
  await expect(createStageOneApprovedPlaybackGrant({...unsafe,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now}))
   .rejects.toBeInstanceOf(StageOneAudioReleaseError);
  const long=setup();
  long.storage.createPlaybackGrant=vi.fn(async()=>({url:"https://private.example.test/play",expiresAt:"2026-12-09T04:20:00.000Z"}));
  await expect(createStageOneApprovedPlaybackGrant({...long,listeningScriptId:asset.listening_script_id,profile:"slow_clear",now}))
   .rejects.toMatchObject({code:"PLAYBACK_GRANT_INVALID"});
 });
});
