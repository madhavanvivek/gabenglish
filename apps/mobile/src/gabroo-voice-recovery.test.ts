import {describe,expect,it} from "vitest";
import {recoverGabrooVoiceAttempt} from "./gabroo-voice-recovery.js";

describe("recoverGabrooVoiceAttempt",()=>{
 it("preserves a learner draft when the server requires a spoken attempt",()=>{
  const result=recoverGabrooVoiceAttempt(428,"I would like to practise ordering food.");
  expect(result.draft).toBe("I would like to practise ordering food.");
  expect(result.clearVoiceConfirmation).toBe(true);
  expect(result.message).toContain("requires a verified spoken attempt");
  expect(result.message).toContain("record and review");
 });
 it("preserves reviewed text when a voice receipt expires or has already been used",()=>{
  const result=recoverGabrooVoiceAttempt(410,"I need a bus ticket, please.");
  expect(result.draft).toBe("I need a bus ticket, please.");
  expect(result.clearVoiceConfirmation).toBe(true);
  expect(result.message).toContain("expired or was already used");
  expect(result.message).toContain("I need a bus ticket, please.");
 });
 it("preserves Unicode learner text without normalising it",()=>{
  const text="എനിക്ക് ഒരു ടിക്കറ്റ് വേണം. I need a ticket.";
  expect(recoverGabrooVoiceAttempt(410,text).draft).toBe(text);
 });
});
