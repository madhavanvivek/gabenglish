import {describe,expect,it} from "vitest";
import {claimRevisionSubmission,releaseRevisionSubmission} from "./revision-submission-guard.js";

describe("revision submission guard",()=>{
 it("allows one submission and rejects a second while it is in flight",()=>{
  const lock:{current:string|null}={current:null};
  expect(claimRevisionSubmission(lock,"lesson::exercise::1")).toBe(true);
  expect(claimRevisionSubmission(lock,"lesson::exercise::2")).toBe(false);
  expect(lock.current).toBe("lesson::exercise::1");
 });
 it("releases only the submission that owns the lock",()=>{
  const lock:{current:string|null}={current:"lesson::exercise::2"};
  releaseRevisionSubmission(lock,"lesson::exercise::1");
  expect(lock.current).toBe("lesson::exercise::2");
  releaseRevisionSubmission(lock,"lesson::exercise::2");
  expect(lock.current).toBeNull();
 });
});
