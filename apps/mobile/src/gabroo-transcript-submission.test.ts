import {describe,it,expect} from "vitest";
import {canSubmitGabrooReviewedTranscript} from "./gabroo-transcript-submission";

const ready={
 voiceConsent:true,
 transcriptionConsent:true,
 conversationActive:true,
 transcriptVerified:true,
 voiceReceiptAvailable:true,
 reviewedText:"  I would like a cup of tea.  ",
 busy:false,
 persistenceInFlight:false,
};

describe("Gabroo transcript submission",()=>{
 it("requires all explicit consent and verification gates",()=>{
  expect(canSubmitGabrooReviewedTranscript(ready)).toBe(true);
  for(const key of ["voiceConsent","transcriptionConsent","conversationActive","transcriptVerified","voiceReceiptAvailable"] as const){
   expect(canSubmitGabrooReviewedTranscript({...ready,[key]:false}),key).toBe(false);
  }
 });

 it("rejects blank reviewed text",()=>{
  for(const reviewedText of ["","   ","\n\t"]){
   expect(canSubmitGabrooReviewedTranscript({...ready,reviewedText})).toBe(false);
  }
 });

 it("rejects in-flight or busy states",()=>{
  expect(canSubmitGabrooReviewedTranscript({...ready,busy:true})).toBe(false);
  expect(canSubmitGabrooReviewedTranscript({...ready,persistenceInFlight:true})).toBe(false);
 });
});
