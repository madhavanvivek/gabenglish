import test from "node:test";
import assert from "node:assert/strict";
import {validateReviewerEvidence} from "./reviewer-evidence.mjs";
const note={text:"Clarify the Malayalam example.",reviewer:"Editor A",reviewed_at:"2026-12-12T10:00:00Z"};
test("accepts pending review without reviewer metadata",()=>{
 assert.deepEqual(validateReviewerEvidence({status:"pending",reviewer:null,reviewed_at:null,notes:[]}),[]);
});
test("requires identity and strict timestamp for in-review and approved states",()=>{
 for(const status of ["in_review","approved"]){
  assert.deepEqual(validateReviewerEvidence({status,reviewer:"Editor A",reviewed_at:note.reviewed_at,notes:[]}),[]);
  assert.ok(validateReviewerEvidence({status,reviewer:"",reviewed_at:"2026-02-30T10:00:00Z",notes:[]}).length>0);
 }
});
test("requires a matching reviewer note when requesting changes",()=>{
 assert.deepEqual(validateReviewerEvidence({status:"changes_requested",reviewer:"Editor A",reviewed_at:note.reviewed_at,notes:[note]}),[]);
 assert.ok(validateReviewerEvidence({status:"changes_requested",reviewer:"Editor A",reviewed_at:note.reviewed_at,notes:[]}).some(x=>x.includes("matching reviewer note")));
 assert.ok(validateReviewerEvidence({status:"changes_requested",reviewer:"Editor A",reviewed_at:note.reviewed_at,notes:[{...note,reviewer:"Someone else"}]}).length>0);
});
test("rejects malformed note evidence and stale pending metadata",()=>{
 assert.ok(validateReviewerEvidence({status:"pending",reviewer:"Editor A",reviewed_at:null,notes:[]}).length>0);
 assert.ok(validateReviewerEvidence({status:"in_review",reviewer:"Editor A",reviewed_at:"2026-12-12",notes:[{text:"x",reviewer:"Editor A",reviewed_at:"2026-12-12"}]}).length>0);
});
