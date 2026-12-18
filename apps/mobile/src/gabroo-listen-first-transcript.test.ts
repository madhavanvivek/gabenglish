import {describe,expect,it} from "vitest";
import {isGabrooListenFirstPrompt,shouldConcealGabrooListenFirstTranscript} from "./gabroo-listen-first-transcript";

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
});
