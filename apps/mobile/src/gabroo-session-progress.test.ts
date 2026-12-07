import {describe,expect,it} from "vitest";
import {buildGabrooSessionProgress} from "./gabroo-session-progress";

describe("buildGabrooSessionProgress",()=>{
  it("counts non-empty learner turns and returns the latest learner message",()=>{
    expect(buildGabrooSessionProgress([
      {role:"assistant",content:"Tell me about your day."},
      {role:"user",content:"I went to work."},
      {role:"assistant",content:"What did you do there?"},
      {role:"user",content:"I met my friend."}
    ],"ml_to_en")).toEqual({learnerTurnCount:2,latestLearnerMessage:"I met my friend.",targetLanguageLabel:"English practice"});
  });

  it("labels Malayalam as the target language in the reverse learning direction",()=>{
    expect(buildGabrooSessionProgress([{role:"user",content:"നമസ്കാരം"}],"en_to_ml")?.targetLanguageLabel).toBe("Malayalam practice");
  });

  it("does not count assistant messages or empty learner messages",()=>{
    expect(buildGabrooSessionProgress([
      {role:"assistant",content:"Hello!"},
      {role:"user",content:"   "}
    ],"ml_to_en")).toBeNull();
  });

  it("trims and visibly marks a truncated learner excerpt",()=>{
    const longMessage="  "+"a".repeat(240)+"  ";
    const result=buildGabrooSessionProgress([{role:"user",content:longMessage}],"ml_to_en");
    expect(result?.learnerTurnCount).toBe(1);
    expect(result?.latestLearnerMessage).toBe("a".repeat(179)+"…");
    expect(Array.from(result?.latestLearnerMessage??"")).toHaveLength(180);
  });

  it("does not split a Unicode surrogate pair when truncating",()=>{
    const message="a".repeat(178)+"😀"+"z".repeat(20);
    const result=buildGabrooSessionProgress([{role:"user",content:message}],"ml_to_en");
    expect(result?.latestLearnerMessage).toBe("a".repeat(178)+"😀…");
    expect(Array.from(result?.latestLearnerMessage??"")).toHaveLength(180);
  });

  it("keeps shorter learner messages unchanged",()=>{
    const message="I am learning English.";
    expect(buildGabrooSessionProgress([{role:"user",content:message}],"ml_to_en")?.latestLearnerMessage).toBe(message);
  });
});
