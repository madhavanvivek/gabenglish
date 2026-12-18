import test from "node:test";
import assert from "node:assert/strict";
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

test("Gabroo transcript submission requires all explicit consent and verification gates",()=>{
 assert.equal(canSubmitGabrooReviewedTranscript(ready),true);
 for(const key of ["voiceConsent","transcriptionConsent","conversationActive","transcriptVerified","voiceReceiptAvailable"] as const){
  assert.equal(canSubmitGabrooReviewedTranscript({...ready,[key]:false}),false,key);
 }
});

test("Gabroo transcript submission rejects blank reviewed text",()=>{
 for(const reviewedText of ["","   ","\n\t"]){
  assert.equal(canSubmitGabrooReviewedTranscript({...ready,reviewedText}),false);
 }
});

test("Gabroo transcript submission rejects in-flight or busy states",()=>{
 assert.equal(canSubmitGabrooReviewedTranscript({...ready,busy:true}),false);
 assert.equal(canSubmitGabrooReviewedTranscript({...ready,persistenceInFlight:true}),false);
});
