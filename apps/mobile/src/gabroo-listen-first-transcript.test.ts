import {describe,expect,it} from "vitest";
import {findPendingGabrooListenFirstReply,isGabrooListenFirstPrompt,shouldConcealGabrooListenFirstTranscript,shouldRecordGabrooListenFirstPlaybackReceipt} from "./gabroo-listen-first-transcript";

describe("Gabroo listen-first transcript gate",()=>{
 it("recognizes listen-first exercise prompts",()=>{
  expect(isGabrooListenFirstPrompt("LISTEN FIRST, THEN SPEAK. Start now.")).toBe(true);
  expect(isGabrooListenFirstPrompt("Please practise a normal conversation.")).toBe(false);
 });
 it("conceals only the selected tutor reply",()=>{
  expect(shouldConcealGabrooListenFirstTranscript("reply-1","reply-1")).toBe(true);
  expect(shouldConcealGabrooListenFirstTranscript("reply-2","reply-1")).toBe(false);
  expect(shouldConcealGabrooListenFirstTranscript("reply-1",null)).toBe(false);
 });
 it("restores only the tutor reply after the latest listen-first prompt",()=>{
  const messages=[
   {id:"u1",role:"user",content:"LISTEN FIRST, THEN SPEAK. exercise one"},
   {id:"a1",role:"assistant",content:"First spoken line"},
   {id:"u2",role:"user",content:"A normal follow-up"},
   {id:"a2",role:"assistant",content:"Follow-up reply"},
  ];
  expect(findPendingGabrooListenFirstReply(messages)).toBe("a1");
  expect(findPendingGabrooListenFirstReply(messages.slice(0,2))).toBe("a1");
  expect(findPendingGabrooListenFirstReply([
   {id:"u1",role:"user",content:"LISTEN FIRST, THEN SPEAK"},
   {id:"a1",role:"assistant",content:"First line"},
   {id:"u2",role:"user",content:"A follow-up before listening"},
  ])).toBe("a1");
  expect(findPendingGabrooListenFirstReply([{id:"u",role:"user",content:"LISTEN FIRST, THEN SPEAK"}])).toBe(null);
  expect(findPendingGabrooListenFirstReply([{id:"u",role:"user",content:"Normal chat"}])).toBe(null);
  expect(findPendingGabrooListenFirstReply([{id:"u1",role:"user",content:"LISTEN FIRST, THEN SPEAK"},{id:"u2",role:"user",content:"I have another question"}])).toBe(null);
  expect(findPendingGabrooListenFirstReply([{id:"u1",role:"user",content:"LISTEN FIRST, THEN SPEAK"},{id:"a1",role:"assistant",content:"Listen to this"},{id:"u2",role:"user",content:"My attempt"},{id:"u3",role:"user",content:"LISTEN FIRST, THEN SPEAK again"},{id:"a2",role:"assistant",content:"New exercise"}])).toBe("a2");
 });
});


describe("Gabroo listen-first playback receipt completion gate",()=>{
 it("records only the fully completed reply that is currently concealed",()=>{
  expect(shouldRecordGabrooListenFirstPlaybackReceipt("reply-1","reply-1",true,true,"conversation-1","conversation-1")).toBe(true);
 });
 it("does not record a receipt when playback was interrupted or a segment failed",()=>{
  expect(shouldRecordGabrooListenFirstPlaybackReceipt("reply-1","reply-1",false,true,"conversation-1","conversation-1")).toBe(false);
 });
 it("does not record a receipt after the playback run has been superseded",()=>{
  expect(shouldRecordGabrooListenFirstPlaybackReceipt("reply-1","reply-1",true,false,"conversation-1","conversation-1")).toBe(false);
 });
 it("does not record receipts for replies outside the active listen-first gate",()=>{
  expect(shouldRecordGabrooListenFirstPlaybackReceipt("reply-2","reply-1",true,true,"conversation-1","conversation-1")).toBe(false);
  expect(shouldRecordGabrooListenFirstPlaybackReceipt("reply-1",null,true,true,"conversation-1","conversation-1")).toBe(false);
 });
});

 it("does not record playback completed in a conversation that is no longer active",()=>{
  expect(shouldRecordGabrooListenFirstPlaybackReceipt("reply-1","reply-1",true,true,"conversation-1","conversation-2")).toBe(false);
 });
 it("does not record a receipt without a valid conversation owner",()=>{
  expect(shouldRecordGabrooListenFirstPlaybackReceipt("reply-1","reply-1",true,true,null,"conversation-1")).toBe(false);
 });
