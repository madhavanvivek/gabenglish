import {describe,expect,it} from "vitest";
import {
 validateStageOneAudioObjectMetadata,
 validateStageOneAudioPlaybackGrant,
 validateStageOneAudioUploadIntent
} from "./stage-one-listening-audio-storage.js";

const now=Date.parse("2026-12-08T12:00:00.000Z");
const expected={objectKey:"stage-one/script-01/slow-clear.m4a",contentType:"audio/mp4" as const,maxBytes:8*1024*1024};

describe("Stage 1 listening audio storage contract",()=>{
 it("accepts only private HTTPS upload intents for the expected object and media type",()=>{
  expect(validateStageOneAudioUploadIntent({
   objectKey:expected.objectKey,url:"https://storage.example.test/upload?signature=temporary",
   method:"PUT",headers:{"Content-Type":"audio/mp4","If-None-Match":"*"},expiresAt:"2026-12-08T12:05:00.000Z"
  },expected,now)).toBe(true);
 });

 it("rejects upload URL credential leakage, HTTP, wrong keys, methods, headers and excessive TTL",()=>{
  const base={objectKey:expected.objectKey,url:"https://storage.example.test/upload?signature=x",method:"PUT" as const,headers:{"content-type":"audio/mp4","if-none-match":"*"},expiresAt:"2026-12-08T12:10:00.000Z"};
  expect(validateStageOneAudioUploadIntent({...base,url:"http://storage.example.test/upload"},expected,now)).toBe(false);
  expect(validateStageOneAudioUploadIntent({...base,url:"https://user:pass@storage.example.test/upload"},expected,now)).toBe(false);
  expect(validateStageOneAudioUploadIntent({...base,objectKey:"other/object"},expected,now)).toBe(false);
  expect(validateStageOneAudioUploadIntent({...base,method:"GET" as "PUT"},expected,now)).toBe(false);
  expect(validateStageOneAudioUploadIntent({...base,headers:{"content-type":"audio/wav"}},expected,now)).toBe(false);
  expect(validateStageOneAudioUploadIntent({...base,headers:{"content-type":"audio/mp4","Content-Type":"audio/wav","if-none-match":"*"}},expected,now)).toBe(false);
  expect(validateStageOneAudioUploadIntent({...base,expiresAt:"2026-12-08T12:06:00.000Z"},expected,now)).toBe(false);
  expect(validateStageOneAudioUploadIntent({...base,expiresAt:"not-a-date"},expected,now)).toBe(false);
  expect(validateStageOneAudioUploadIntent({...base,expiresAt:"2026-12-08T12:00:10.000Z"},expected,now)).toBe(false);
 });

 it("accepts storage-inspected metadata only when it matches the exact upload contract",()=>{
  const valid={objectKey:expected.objectKey,contentType:"audio/mp4",sizeBytes:48231,checksumSha256:"a".repeat(64),durationMs:4200};
  expect(validateStageOneAudioObjectMetadata(valid,expected)).toBe(true);
  expect(validateStageOneAudioObjectMetadata({...valid,objectKey:"other"},expected)).toBe(false);
  expect(validateStageOneAudioObjectMetadata({...valid,contentType:"audio/wav"},expected)).toBe(false);
  expect(validateStageOneAudioObjectMetadata({...valid,sizeBytes:0},expected)).toBe(false);
  expect(validateStageOneAudioObjectMetadata({...valid,sizeBytes:expected.maxBytes+1},expected)).toBe(false);
  expect(validateStageOneAudioObjectMetadata({...valid,checksumSha256:"invalid"},expected)).toBe(false);
  expect(validateStageOneAudioObjectMetadata({...valid,durationMs:0},expected)).toBe(false);
  expect(validateStageOneAudioObjectMetadata({...valid,durationMs:1.5},expected)).toBe(false);
  expect(validateStageOneAudioObjectMetadata({...valid,durationMs:Number.MAX_SAFE_INTEGER+1},expected)).toBe(false);
  expect(validateStageOneAudioObjectMetadata({...valid,sizeBytes:1.5},expected)).toBe(false);
 });

 it("fails closed when storage adapters return malformed objects or headers",()=>{
  const upload={objectKey:expected.objectKey,url:"https://storage.example.test/upload",method:"PUT" as const,headers:{"content-type":"audio/mp4","if-none-match":"*"},expiresAt:"2026-12-08T12:10:00.000Z"};
  expect(validateStageOneAudioUploadIntent(null as never,expected,now)).toBe(false);
  expect(validateStageOneAudioUploadIntent({...upload,headers:null as never},expected,now)).toBe(false);
  expect(validateStageOneAudioUploadIntent({...upload,headers:{"content-type":42} as never},expected,now)).toBe(false);
  expect(validateStageOneAudioObjectMetadata(null as never,expected)).toBe(false);
  expect(validateStageOneAudioObjectMetadata({...{objectKey:expected.objectKey,contentType:"audio/mp4",sizeBytes:10,checksumSha256:"a".repeat(64),durationMs:100},checksumSha256:null} as never,expected)).toBe(false);
  expect(validateStageOneAudioPlaybackGrant(null as never,now)).toBe(false);
  expect(validateStageOneAudioPlaybackGrant({url:42,expiresAt:"2026-12-08T12:02:00.000Z"} as never,now)).toBe(false);
 });

 it("accepts short-lived HTTPS playback grants and rejects unsafe or long-lived grants",()=>{
  expect(validateStageOneAudioPlaybackGrant({
   url:"https://storage.example.test/play?signature=temporary",
   expiresAt:"2026-12-08T12:02:00.000Z"
  },now)).toBe(true);
  expect(validateStageOneAudioPlaybackGrant({
   url:"http://storage.example.test/play",
   expiresAt:"2026-12-08T12:02:00.000Z"
  },now)).toBe(false);
  expect(validateStageOneAudioPlaybackGrant({
   url:"https://storage.example.test/play",
   expiresAt:"2026-12-08T13:00:00.000Z"
  },now)).toBe(false);
  expect(validateStageOneAudioPlaybackGrant({
   url:"https://storage.example.test/play",
   expiresAt:"2026-12-08T12:00:10.000Z"
  },now)).toBe(false);
 });
});
