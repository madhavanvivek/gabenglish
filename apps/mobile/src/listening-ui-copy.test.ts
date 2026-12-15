import {describe,expect,it} from "vitest";
import {getListeningUiCopy} from "./listening-ui-copy.js";

describe("getListeningUiCopy",()=>{
 it("uses Malayalam interface copy for Malayalam-to-English learners",()=>{
  const copy=getListeningUiCopy("ml_to_en");
  expect(copy.naturalPace).toBe("സ്വാഭാവിക വേഗം");
  expect(copy.showTranscript).toBe("എഴുത്തുരൂപം കാണുക");
  expect(copy.playbackError).toContain("ഓഡിയോ");
  expect(copy.listenBeforeAnswer).toContain("ഉത്തരം");
  expect(copy.finishPlaybackToUnlock).toContain("ഓഡിയോ");
  expect(copy.checkListeningAnswer).toBe("ഉത്തരം പരിശോധിക്കുക");
 });
 it("uses English interface copy for English-to-Malayalam learners",()=>{
  const copy=getListeningUiCopy("en_to_ml");
  expect(copy.naturalPace).toBe("Natural pace");
  expect(copy.showTranscript).toBe("Show listening transcript");
  expect(copy.playbackError.toLowerCase()).toContain("audio");
  expect(copy.listenBeforeAnswer).toBe("LISTEN BEFORE YOU ANSWER");
  expect(copy.finishPlaybackToUnlock).toContain("Play the listening activity");
  expect(copy.checkListeningAnswer).toBe("Check answer");
 });
 it("provides complete playback and transcript states in both directions",()=>{
  const keys=Object.keys(getListeningUiCopy("ml_to_en")).sort();
  expect(keys).toEqual(Object.keys(getListeningUiCopy("en_to_ml")).sort());
  for(const direction of ["ml_to_en","en_to_ml"] as const){
   const copy=getListeningUiCopy(direction);
   for(const value of Object.values(copy))expect(value.trim().length).toBeGreaterThan(0);
  }
 });
});
