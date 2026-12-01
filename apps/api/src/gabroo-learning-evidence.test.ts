import {describe,it,expect} from "vitest";
import {validateGabrooLearningObservations} from "./gabroo-learning-evidence.js";

describe("Gabroo structured learning evidence contract",()=>{
  it("accepts a small, typed successful-use observation",()=>{
    const result=validateGabrooLearningObservations({observations:[{
      observationType:"successful_use",
      skill:"grammar",
      evidenceSource:"typed",
      confidence:0.8,
      evidenceExcerpt:"Yesterday I went to work.",
    }]});
    expect(result.valid).toBe(true);
  });

  it("requires audio evidence for pronunciation observations",()=>{
    const result=validateGabrooLearningObservations({observations:[{
      observationType:"recurring_error",
      skill:"pronunciation",
      evidenceSource:"voice_transcript",
      confidence:0.7,
    }]});
    expect(result.valid).toBe(false);
    if(!result.valid)expect(result.issues[0]?.message).toContain("audio evidence");
  });

  it("rejects out-of-range confidence and oversized excerpts",()=>{
    const result=validateGabrooLearningObservations({observations:[{
      observationType:"hint_needed",
      skill:"vocabulary",
      evidenceSource:"typed",
      confidence:1.2,
      evidenceExcerpt:"x".repeat(241),
    }]});
    expect(result.valid).toBe(false);
  });

  it("rejects unknown fields so provider metadata cannot leak into the record",()=>{
    const result=validateGabrooLearningObservations({observations:[{
      observationType:"learner_question",
      skill:"comprehension",
      evidenceSource:"typed",
      confidence:0.5,
      rawTranscript:"entire conversation",
    }]});
    expect(result.valid).toBe(false);
  });

  it("limits each turn to five observations and rejects unknown observation types",()=>{
    const observation={observationType:"self_correction",skill:"communication",evidenceSource:"typed",confidence:0.9};
    expect(validateGabrooLearningObservations({observations:Array.from({length:6},()=>observation)}).valid).toBe(false);
    expect(validateGabrooLearningObservations({observations:[{...observation,observationType:"mastered"}]}).valid).toBe(false);
  });

  it("allows empty observations when a turn provides no reliable learning signal",()=>{
    expect(validateGabrooLearningObservations({observations:[]})).toEqual({valid:true,data:{observations:[]}});
  });

  it("rejects non-object payloads and extra top-level fields",()=>{
    expect(validateGabrooLearningObservations(null).valid).toBe(false);
    expect(validateGabrooLearningObservations({observations:[],proficiencyLevel:5}).valid).toBe(false);
  });
});
