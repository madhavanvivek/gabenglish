import {describe,expect,it} from "vitest";
import {
  beginRequestGeneration,
  invalidateRequestGeneration,
  isRequestGenerationCurrent,
} from "./request-generation";

describe("request generation",()=>{
  it("accepts only the newest overlapping request",()=>{
    const state={current:0};
    const first=beginRequestGeneration(state);
    const second=beginRequestGeneration(state);
    expect(isRequestGenerationCurrent(state,first)).toBe(false);
    expect(isRequestGenerationCurrent(state,second)).toBe(true);
  });

  it("invalidates an in-flight request when its screen loses focus",()=>{
    const state={current:0};
    const request=beginRequestGeneration(state);
    invalidateRequestGeneration(state);
    expect(isRequestGenerationCurrent(state,request)).toBe(false);
  });

  it("allows a fresh request after invalidation",()=>{
    const state={current:0};
    const oldRequest=beginRequestGeneration(state);
    invalidateRequestGeneration(state);
    const freshRequest=beginRequestGeneration(state);
    expect(isRequestGenerationCurrent(state,oldRequest)).toBe(false);
    expect(isRequestGenerationCurrent(state,freshRequest)).toBe(true);
  });
});
