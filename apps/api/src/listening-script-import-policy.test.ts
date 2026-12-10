import {describe,expect,it} from "vitest";
import {shouldResetListeningScriptReviews,stableListeningScriptJson} from "./listening-script-import-policy.js";

describe("Stage 1 listening import review policy",()=>{
 const content={title:"At the station",turns:[{speaker:"Gabroo",text:"Where is platform two?"}]};
 it("preserves review decisions when the imported content and source version are unchanged",()=>{
  expect(shouldResetListeningScriptReviews({source_version:"0.6.0",content},{source_version:"0.6.0",content:{title:"At the station",turns:[{speaker:"Gabroo",text:"Where is platform two?"}]}})).toBe(false);
 });
 it("ignores object key order when comparing JSON content",()=>{
  expect(stableListeningScriptJson({b:2,a:{y:2,x:1}})).toBe(stableListeningScriptJson({a:{x:1,y:2},b:2}));
  expect(shouldResetListeningScriptReviews({source_version:"0.6.0",content:{b:2,a:1}},{source_version:"0.6.0",content:{a:1,b:2}})).toBe(false);
 });
 it("resets every sign-off when the source version changes",()=>{
  expect(shouldResetListeningScriptReviews({source_version:"0.6.0",content},{source_version:"0.7.0",content})).toBe(true);
 });
 it("resets every sign-off when learner-facing script content changes",()=>{
  expect(shouldResetListeningScriptReviews({source_version:"0.6.0",content},{source_version:"0.6.0",content:{...content,turns:[{speaker:"Gabroo",text:"Where is platform three?"}]}})).toBe(true);
 });
 it("does not request a reset for a newly imported script with no prior sign-offs",()=>{
  expect(shouldResetListeningScriptReviews(undefined,{source_version:"0.6.0",content})).toBe(false);
 });
});
