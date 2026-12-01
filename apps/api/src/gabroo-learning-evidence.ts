import {z} from "zod";

export const gabrooEvidenceSourceSchema=z.enum(["typed","voice_transcript","audio"]);
export const gabrooObservationTypeSchema=z.enum([
  "successful_use",
  "self_correction",
  "hint_needed",
  "recurring_error",
  "learner_question",
]);
export const gabrooSkillSchema=z.enum([
  "grammar",
  "vocabulary",
  "comprehension",
  "communication",
  "pronunciation",
  "register",
]);

/**
 * Minimal, learner-scoped teaching evidence.
 * This is an observation contract, not a proficiency score or a transcript archive.
 */
export const gabrooLearningObservationSchema=z.object({
  observationType:gabrooObservationTypeSchema,
  skill:gabrooSkillSchema,
  topicId:z.string().trim().min(1).max(100).optional(),
  contentId:z.string().uuid().optional(),
  evidenceSource:gabrooEvidenceSourceSchema,
  confidence:z.number().min(0).max(1),
  evidenceExcerpt:z.string().trim().min(1).max(240).optional(),
}).strict().superRefine((value,context)=>{
  if(value.skill==="pronunciation"&&value.evidenceSource!=="audio"){
    context.addIssue({
      code:z.ZodIssueCode.custom,
      path:["evidenceSource"],
      message:"Pronunciation observations require audio evidence, not a transcript.",
    });
  }
});

export const gabrooLearningObservationsSchema=z.object({
  observations:z.array(gabrooLearningObservationSchema).max(5),
}).strict();

export type GabrooLearningObservation=z.infer<typeof gabrooLearningObservationSchema>;
export type GabrooLearningObservations=z.infer<typeof gabrooLearningObservationsSchema>;

export type GabrooEvidenceValidationResult=
  | {valid:true;data:GabrooLearningObservations}
  | {valid:false;issues:Array<{path:string;message:string}>};

/** Parse untrusted provider output before it can be considered for learner evidence. */
export function validateGabrooLearningObservations(input:unknown):GabrooEvidenceValidationResult{
  const parsed=gabrooLearningObservationsSchema.safeParse(input);
  if(!parsed.success){
    return {
      valid:false,
      issues:parsed.error.issues.map(issue=>({
        path:issue.path.map(String).join("."),
        message:issue.message,
      })),
    };
  }
  return {valid:true,data:parsed.data};
}
