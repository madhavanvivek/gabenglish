import {describe,expect,it} from "vitest";
import {stageOneCheckpointDomains} from "./stage-one-checkpoint.js";

describe("Stage 1 checkpoint preparation content",()=>{
 it("covers the five agreed learning domains in a stable order",()=>{
  expect(stageOneCheckpointDomains.map(item=>item.title)).toEqual([
   "Everyday vocabulary",
   "Grammar and sentence patterns",
   "Listening comprehension",
   "Sentence construction",
   "Guided conversation",
  ]);
  expect(stageOneCheckpointDomains.map(item=>item.number)).toEqual(["01","02","03","04","05"]);
 });
 it("explains both the task focus and meaningful evidence for every domain",()=>{
  for(const item of stageOneCheckpointDomains){
   expect(item.description.trim().length).toBeGreaterThan(30);
   expect(item.evidence.trim().length).toBeGreaterThan(30);
  }
  for(const item of stageOneCheckpointDomains){
   expect(item.titleMl).toSatisfy(value=>Array.from(value).some(char=>{const code=char.codePointAt(0)!;return code>=0x0D00&&code<=0x0D7F;}));
   expect(item.descriptionMl).toSatisfy(value=>Array.from(value).some(char=>{const code=char.codePointAt(0)!;return code>=0x0D00&&code<=0x0D7F;}));
   expect(item.evidenceMl).toSatisfy(value=>Array.from(value).some(char=>{const code=char.codePointAt(0)!;return code>=0x0D00&&code<=0x0D7F;}));
  }
 });
 it("does not treat a transcript as proof of listening or pronunciation",()=>{
  const listening=stageOneCheckpointDomains.find(item=>item.title==="Listening comprehension")!;
  const conversation=stageOneCheckpointDomains.find(item=>item.title==="Guided conversation")!;
  expect(listening.evidence).toMatch(/transcript alone does not count/i);
  expect(conversation.evidence).toMatch(/transcript cannot verify pronunciation/i);
 });
});
