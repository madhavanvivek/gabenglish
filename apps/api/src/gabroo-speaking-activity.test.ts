import {describe,it,expect} from "vitest";
import {recordVerifiedGabrooSpeakingTurn} from "./gabroo-speaking-activity.js";

describe("verified Gabroo lesson speaking activity",()=>{
 it("locks the learner-owned active session and stores one confirmed voice turn",async()=>{
  const calls:Array<{sql:string;values?:unknown[]}>= [];
  const client={query:async(sql:string,values?:unknown[])=>{
   calls.push({sql,values});
   if(sql.includes("SELECT id FROM speaking_sessions"))return {rows:[{id:"session-1"}]};
   if(sql.includes("MAX(sequence_number)"))return {rows:[{sequence_number:3}]};
   return {rows:[]};
  }} as any;
  await recordVerifiedGabrooSpeakingTurn(client,{
   learnerId:"learner-1",learningSessionId:"session-1",
   learnerTranscript:"I go to the market.",gabrooReply:"Good! Where do you go?",
   inputLanguage:"en",supportLanguage:"ml"
  });
  expect(calls).toHaveLength(3);
  expect(calls[0]?.sql).toContain("user_id=$2");
  expect(calls[0]?.sql).toContain("FOR UPDATE");
  expect(calls[1]?.values).toEqual(["session-1"]);
  expect(calls[2]?.sql).toContain("INSERT INTO speaking_turns");
  expect(calls[2]?.values).toEqual(["session-1",3,"I go to the market.","Good! Where do you go?","en","ml"]);
 });
 it("refuses to record a turn for a missing, inactive, or differently owned session",async()=>{
  const calls:string[]=[];
  const client={query:async(sql:string)=>{calls.push(sql);return {rows:[]};}} as any;
  await expect(recordVerifiedGabrooSpeakingTurn(client,{
   learnerId:"learner-1",learningSessionId:"session-1",
   learnerTranscript:"Hello.",gabrooReply:"Hi!",inputLanguage:"unknown",supportLanguage:"ml"
  })).rejects.toThrow("Lesson speaking session is not active");
  expect(calls).toHaveLength(1);
 });
 it("does not insert a turn if the sequence cannot be allocated",async()=>{
  let inserts=0;
  const client={query:async(sql:string)=>{
   if(sql.includes("SELECT id FROM speaking_sessions"))return {rows:[{id:"session-1"}]};
   if(sql.includes("MAX(sequence_number)"))return {rows:[{sequence_number:null}]};
   if(sql.includes("INSERT INTO speaking_turns"))inserts++;
   return {rows:[]};
  }} as any;
  await expect(recordVerifiedGabrooSpeakingTurn(client,{
   learnerId:"learner-1",learningSessionId:"session-1",
   learnerTranscript:"Hello.",gabrooReply:"Hi!",inputLanguage:"unknown",supportLanguage:"ml"
  })).rejects.toThrow("Lesson speaking turn sequence is unavailable");
  expect(inserts).toBe(0);
 });

 it("propagates a speaking-turn insert failure so the enclosing message transaction can roll back",async()=>{
  const failure=new Error("speaking turn insert failed");
  const calls:string[]=[];
  const client={query:async(sql:string)=>{
   calls.push(sql);
   if(sql.includes("SELECT id FROM speaking_sessions"))return {rows:[{id:"session-1"}]};
   if(sql.includes("MAX(sequence_number)"))return {rows:[{sequence_number:1}]};
   if(sql.includes("INSERT INTO speaking_turns"))throw failure;
   throw new Error("Unexpected query: "+sql);
  }} as any;
  await expect(recordVerifiedGabrooSpeakingTurn(client,{
   learnerId:"learner-1",learningSessionId:"session-1",
   learnerTranscript:"I am practising.",gabrooReply:"Good work!",
   inputLanguage:"en",supportLanguage:"ml"
  })).rejects.toBe(failure);
  expect(calls).toHaveLength(3);
  expect(calls[2]).toContain("INSERT INTO speaking_turns");
 });

 it("rejects blank learner or tutor text before touching the database",async()=>{
  let queries=0;
  const client={query:async()=>{queries++;return {rows:[{id:"session-1"}]};}} as any;
  await expect(recordVerifiedGabrooSpeakingTurn(client,{
   learnerId:"learner-1",learningSessionId:"session-1",
   learnerTranscript:"   ",gabrooReply:"Hi!",inputLanguage:"en",supportLanguage:"ml"
  })).rejects.toThrow("Lesson speaking turn text is unavailable");
  await expect(recordVerifiedGabrooSpeakingTurn(client,{
   learnerId:"learner-1",learningSessionId:"session-1",
   learnerTranscript:"Hello.",gabrooReply:"  ",inputLanguage:"en",supportLanguage:"ml"
  })).rejects.toThrow("Lesson speaking turn text is unavailable");
  expect(queries).toBe(0);
 });
 it("rejects unsupported runtime language values before touching the database",async()=>{
  let queries=0;
  const client={query:async()=>{queries++;return {rows:[{id:"session-1"}]};}} as any;
  await expect(recordVerifiedGabrooSpeakingTurn(client,{
   learnerId:"learner-1",learningSessionId:"session-1",
   learnerTranscript:"Hello.",gabrooReply:"Hi!",inputLanguage:"fr",supportLanguage:"ml"
  } as any)).rejects.toThrow("Lesson speaking turn language is unsupported");
  expect(queries).toBe(0);
 });

 it("rejects malformed runtime identity and transcript values without touching the database",async()=>{
  let queries=0;
  const client={query:async()=>{queries++;return {rows:[{id:"session-1"}]};}} as any;
  const base={
   learnerId:"learner-1",learningSessionId:"session-1",
   learnerTranscript:"Hello.",gabrooReply:"Hi!",
   inputLanguage:"en" as const,supportLanguage:"ml" as const
  };
  for(const input of [
   {...base,learnerId:null},
   {...base,learningSessionId:42},
   {...base,learnerTranscript:null},
   {...base,gabrooReply:42}
  ]){
   await expect(recordVerifiedGabrooSpeakingTurn(client,input as any)).rejects.toThrow(/identity is unavailable|text is unavailable/);
  }
  expect(queries).toBe(0);
 });

});