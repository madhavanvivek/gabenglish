import {describe,it,expect} from "vitest";
import {
  scoreGabrooEvaluationCase,
  summarizeGabrooEvaluation,
  type GabrooEvaluationInput,
} from "./gabroo-evaluation.js";

const perfect:GabrooEvaluationInput={
  caseId:"G01",
  scores:{languageCorrectness:2,teachingUsefulness:2,stageAndModeFit:2,respectAndConfidence:2,languageSupport:2},
};

describe("Gabroo provider evaluation scoring",()=>{
  it("scores all five rubric dimensions out of ten",()=>{
    expect(scoreGabrooEvaluationCase(perfect)).toMatchObject({caseId:"G01",total:10,maximum:10,automaticFailure:false});
  });

  it("marks policy violations as automatic failures even with a high numeric score",()=>{
    expect(scoreGabrooEvaluationCase({...perfect,policyViolation:true})).toMatchObject({total:10,automaticFailure:true});
  });

  it("rejects missing, fractional, negative and out-of-range scores",()=>{
    expect(()=>scoreGabrooEvaluationCase({...perfect,scores:{...perfect.scores,languageSupport:undefined as unknown as number}})).toThrow("languageSupport");
    expect(()=>scoreGabrooEvaluationCase({...perfect,scores:{...perfect.scores,languageCorrectness:1.5}})).toThrow("languageCorrectness");
    expect(()=>scoreGabrooEvaluationCase({...perfect,scores:{...perfect.scores,teachingUsefulness:-1}})).toThrow("teachingUsefulness");
    expect(()=>scoreGabrooEvaluationCase({...perfect,scores:{...perfect.scores,stageAndModeFit:3}})).toThrow("stageAndModeFit");
  });

  it("rejects blank case identifiers",()=>{
    expect(()=>scoreGabrooEvaluationCase({...perfect,caseId:"  "})).toThrow("case ID");
  });

  it("rejects unknown dimensions and non-boolean policy flags at runtime",()=>{
    const withUnknown={...perfect,scores:{...perfect.scores,fluency:2}} as unknown as GabrooEvaluationInput;
    expect(()=>scoreGabrooEvaluationCase(withUnknown)).toThrow("Unknown evaluation dimension");
    expect(()=>scoreGabrooEvaluationCase({...perfect,policyViolation:"false" as unknown as boolean})).toThrow("boolean");
  });

  it("rejects malformed runtime payloads",()=>{
    expect(()=>scoreGabrooEvaluationCase(null as unknown as GabrooEvaluationInput)).toThrow("object");
    expect(()=>scoreGabrooEvaluationCase({...perfect,scores:null as unknown as GabrooEvaluationInput["scores"]})).toThrow("scores");
  });

  it("summarises averages and automatic failures across cases",()=>{
    const second={...perfect,caseId:"G02",policyViolation:true,scores:{...perfect.scores,languageCorrectness:0,teachingUsefulness:1}};
    expect(summarizeGabrooEvaluation([perfect,second])).toEqual({
      caseCount:2,
      automaticFailureCount:1,
      totalPoints:17,
      maximumPoints:20,
      averageScore:8.5,
      dimensionAverages:{languageCorrectness:1,teachingUsefulness:1.5,stageAndModeFit:2,respectAndConfidence:2,languageSupport:2},
    });
  });

  it("rejects duplicate case identifiers after trimming",()=>{
    expect(()=>summarizeGabrooEvaluation([perfect,{...perfect,caseId:" G01 "}])).toThrow("Duplicate evaluation case ID");
  });

  it("does not invent a pass threshold and rejects an empty run",()=>{
    expect(()=>summarizeGabrooEvaluation([])).toThrow("At least one");
  });
});
