import {describe,expect,it} from "vitest";
import {findListeningTranscriptActivity,resolveListeningTranscript} from "./listening-transcript.js";

const lesson={
 blocks:[
  {type:"listening",id:"listen-shop",transcript:"Shopkeeper: Hello. Customer: Hi."},
  {type:"exercise",id:"listen-shop-q1",listening_activity_id:"listen-shop",response_type:"single_choice"},
  {type:"exercise",id:"listen-shop-q2",listening_activity_id:"listen-shop",response_type:"single_choice"},
  {type:"listening",id:"listen-directions",transcript:"Visitor: Excuse me. Local: Go straight."},
  {type:"exercise",id:"directions-q1",listening_activity_id:"listen-directions",response_type:"single_choice"}
 ]
};

describe("listening transcript access gate",()=>{
 it("finds only the transcript and exercise IDs associated with the requested activity",()=>{
  expect(findListeningTranscriptActivity(lesson,"listen-shop")).toEqual({
   transcript:"Shopkeeper: Hello. Customer: Hi.",
   exerciseIds:["listen-shop-q1","listen-shop-q2"]
  });
 });

 it("keeps the transcript locked until a matching attempt exists",()=>{
  const activity=findListeningTranscriptActivity(lesson,"listen-shop");
  expect(resolveListeningTranscript(activity,false)).toEqual({status:"locked"});
 });

 it("returns the transcript after a matching attempt is confirmed",()=>{
  const activity=findListeningTranscriptActivity(lesson,"listen-shop");
  expect(resolveListeningTranscript(activity,true)).toEqual({
   status:"available",transcript:"Shopkeeper: Hello. Customer: Hi."
  });
 });

 it("does not resolve an unknown activity",()=>{
  expect(findListeningTranscriptActivity(lesson,"missing")).toBeNull();
  expect(resolveListeningTranscript(null,true)).toEqual({status:"not_found"});
 });

 it("rejects a listening block without a transcript or associated exercises",()=>{
  expect(findListeningTranscriptActivity({blocks:[{type:"listening",id:"empty",transcript:"  "}]}, "empty")).toBeNull();
  expect(findListeningTranscriptActivity({blocks:[{type:"listening",id:"orphan",transcript:"Private words."}]}, "orphan")).toBeNull();
 });

 it("rejects ambiguous duplicate exercise associations",()=>{
  const content={blocks:[
   {type:"listening",id:"listen",transcript:"Private words."},
   {type:"exercise",id:"question",listening_activity_id:"listen"},
   {type:"exercise",id:"question",listening_activity_id:"listen"}
  ]};
  expect(findListeningTranscriptActivity(content,"listen")).toBeNull();
 });

 it("does not match exercises linked to another listening activity",()=>{
  const content={blocks:[
   {type:"listening",id:"listen-a",transcript:"Transcript A."},
   {type:"listening",id:"listen-b",transcript:"Transcript B."},
   {type:"exercise",id:"question-b",listening_activity_id:"listen-b"}
  ]};
  expect(findListeningTranscriptActivity(content,"listen-a")).toBeNull();
 });
 it("rejects duplicate listening activity IDs instead of selecting an ambiguous transcript",()=>{
  const content={blocks:[
   {type:"listening",id:"listen",transcript:"Transcript A."},
   {type:"listening",id:"listen",transcript:"Transcript B."},
   {type:"exercise",id:"question",listening_activity_id:"listen"}
  ]};
  expect(findListeningTranscriptActivity(content,"listen")).toBeNull();
 });

});
