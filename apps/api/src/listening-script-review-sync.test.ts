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

});
