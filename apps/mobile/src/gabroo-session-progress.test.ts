import {describe,expect,it} from "vitest";
import {buildGabrooSessionProgress} from "./gabroo-session-progress";

describe("buildGabrooSessionProgress",()=>{
  it("counts learner messages and returns the latest learner attempt",()=>{
    expect(buildGabrooSessionProgress([
      {role:"assistant",content:"Tell me about your day."},
      {role:"user",content:"I went to work."},
      {role:"assistant",content:"What did you do there?"},
      {role:"user",content:"I met my friend."}
    ])).toEqual({learnerAttemptCount:2,latestLearnerMessage:"I met my friend."});
  });

  it("does not count assistant messages or empty learner messages",()=>{
    expect(buildGabrooSessionProgress([
      {role:"assistant",content:"Hello!"},
      {role:"user",content:"   "}
    ])).toBeNull();
  });

  it("trims and bounds the displayed learner excerpt",()=>{
    const longMessage="  "+"a".repeat(240)+"  ";
    const result=buildGabrooSessionProgress([{role:"user",content:longMessage}]);
    expect(result?.learnerAttemptCount).toBe(1);
    expect(result?.latestLearnerMessage).toBe("a".repeat(180));
  });
});
