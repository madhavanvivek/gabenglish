import {describe,it,expect} from "vitest";
import {projectListeningDecisionNotes,projectListeningReviewerNotes} from "./listening-script-review-sync.js";

describe("authenticated listening reviewer note projection",()=>{
 it("preserves reviewer identity and timestamp in the source-register note shape",()=>{
  expect(projectListeningReviewerNotes({
   status:"changes_requested",
   notes:"Please clarify the second speaker's instruction.",
   reviewer:"editor@example.test",
   reviewedAt:new Date("2026-12-11T10:30:00.000Z")
  })).toEqual([{
   text:"Please clarify the second speaker's instruction.",
   reviewer:"editor@example.test",
   reviewed_at:"2026-12-11T10:30:00.000Z"
  }]);
 });
 it("does not create notes for pending reviews",()=>{
  expect(projectListeningReviewerNotes({status:"pending",notes:null,reviewer:null,reviewedAt:null})).toEqual([]);
 });
 it("rejects note text without authenticated reviewer evidence",()=>{
  expect(()=>projectListeningReviewerNotes({
   status:"changes_requested",notes:"Please revise.",reviewer:null,reviewedAt:null
  })).toThrow(/authenticated reviewer identity and review timestamp/);
 });
 it("retains reviewer notes when a sign-off is approved",()=>{
  expect(projectListeningReviewerNotes({
   status:"approved",
   notes:"The revised dialogue is clear and natural.",
   reviewer:"editor@example.test",
   reviewedAt:"2026-12-11T11:45:00.000Z"
  })).toEqual([{
   text:"The revised dialogue is clear and natural.",
   reviewer:"editor@example.test",
   reviewed_at:"2026-12-11T11:45:00.000Z"
  }]);
 });

 it("keeps approved reviewer notes in the final decision record",()=>{
  const note={text:"Approved after checking the Malayalam phrasing.",reviewer:"editor@example.test",reviewed_at:"2026-12-11T11:45:00.000Z"};
  expect(projectListeningDecisionNotes({
   kerala_malayalam_editor:{notes:[note]},
   english_language_editor:{notes:[]},
   listening_assessment_designer:{notes:[{...note,reviewer:"assessment@example.test"}]}
  },["kerala_malayalam_editor","english_language_editor","listening_assessment_designer"])).toEqual([
   {...note,role:"kerala_malayalam_editor"},
   {...note,reviewer:"assessment@example.test",role:"listening_assessment_designer"}
  ]);
 });

 it("rejects malformed timestamps with a stable validation error",()=>{
  expect(()=>projectListeningReviewerNotes({
   status:"approved",notes:"Looks good.",reviewer:"editor@example.test",reviewedAt:"not-a-timestamp"
  })).toThrow("Reviewer note timestamp is invalid.");
 });
 it("rejects impossible calendar dates and out-of-range UTC offsets",()=>{
  for(const reviewedAt of ["2026-02-30T11:45:00.000Z","2026-13-01T11:45:00.000Z","2026-12-11T11:45:00+14:30"]){
   expect(()=>projectListeningReviewerNotes({
    status:"approved",notes:"Looks good.",reviewer:"editor@example.test",reviewedAt
   })).toThrow("Reviewer note timestamp is invalid.");
  }
 });
 it("does not mutate reviewer notes while projecting final decision notes",()=>{
  const note={text:"Reviewed.",reviewer:"editor@example.test",reviewed_at:"2026-12-11T11:45:00.000Z"};
  const reviewers={kerala_malayalam_editor:{notes:[note]}};
  expect(projectListeningDecisionNotes(reviewers,["kerala_malayalam_editor"])).toEqual([{...note,role:"kerala_malayalam_editor"}]);
  expect(reviewers.kerala_malayalam_editor.notes[0]).toEqual(note);
 });
});
