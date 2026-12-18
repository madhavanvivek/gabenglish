import {z} from "zod";
import {learnerLessonContentSchema,projectLearnerLessonContent,type LearnerLessonContent} from "@gabenglish/contracts";

const approvedReviewerSchema=z.object({status:z.literal("approved"),reviewer:z.string().trim().min(1),reviewed_at:z.string().datetime({offset:true})});
const enrichmentReviewSchema=z.object({
 id:z.string().min(1),kind:z.literal("enrichment"),lesson_id:z.string().min(1),
 source:z.string().regex(/^content\/editorial\/stage-one-enrichment-batch-\d{2}\.json$/u),
 status:z.literal("approved"),decision:z.literal("approved"),
 reviewers:z.object({kerala_malayalam_editor:approvedReviewerSchema,english_language_editor:approvedReviewerSchema,learning_designer:approvedReviewerSchema})
});
const batchSchema=z.object({
 schema_version:z.literal("1.0"),content_id:z.string().min(1),locale:z.literal("ml-IN"),language_pair:z.tuple([z.literal("ml"),z.literal("en")]),direction:z.literal("ml_to_en"),stage:z.literal(1),
 import_policy:z.literal("do_not_import_until_editorial_approval_and_schema_integration"),
 lessons:z.array(z.object({lesson_id:z.string().min(1),independent_practice:z.object({
  task_type:z.string().trim().min(1).max(100),
  prompt_ml:z.string().trim().min(1).max(500).refine(value=>/[\u0D00-\u0D7F]/u.test(value)),
  learner_instruction_en:z.string().trim().min(1).max(500),
  constraints:z.array(z.string().trim().min(1).max(200)).max(6),
  expected_evidence:z.array(z.string().trim().min(1).max(100)).max(8).optional(),
  feedback_policy:z.string().trim().min(1).max(500)
 }),common_errors:z.array(z.object({learner_pattern:z.string().trim().min(1).max(200),correction_en:z.string().trim().min(1).max(300),explanation_ml:z.string().trim().min(1).max(400).refine(value=>/[ഀ-ൿ]/u.test(value)),retry_prompt_ml:z.string().trim().min(1).max(300).refine(value=>/[ഀ-ൿ]/u.test(value))})).max(6).default([]),spaced_review:z.object({prompt_ml:z.string().trim().min(1).max(500).refine(value=>/[ഀ-ൿ]/u.test(value)),context:z.string().trim().min(1).max(500),success_criteria:z.array(z.string().trim().min(1).max(200)).max(8)})}))
});
export type StageOneEnrichmentBatch=z.infer<typeof batchSchema>;
export type StageOneEnrichmentReview=z.infer<typeof enrichmentReviewSchema>;

/** Map one enrichment only after all required editorial roles sign off. */
export function mapApprovedStageOneIndependentPractice(batchInput:unknown,lessonId:string,reviewInput:unknown):Extract<LearnerLessonContent["blocks"][number],{type:"independent_practice"}>{
 const batch=batchSchema.parse(batchInput);
 const review=enrichmentReviewSchema.parse(reviewInput);
 const entry=batch.lessons.find(item=>item.lesson_id===lessonId);
 if(!entry)throw new Error("The requested lesson is not present in this enrichment batch.");
 if(review.lesson_id!==lessonId)throw new Error("Editorial review record does not match the requested lesson.");
 const batchNumber=review.source.match(/batch-(\d{2})/u)?.[1];
 if(!batchNumber)throw new Error("Editorial review record has an invalid source batch.");
 const expectedId="ml-en-stage1-enrichment-batch-"+batchNumber+"::"+lessonId;
 const expectedContentId="ml-en-stage1-enrichment-batch-"+batchNumber;
 const expectedSource="content/editorial/stage-one-enrichment-batch-"+batchNumber+".json";
 if(review.id!==expectedId||batch.content_id!==expectedContentId||review.source!==expectedSource)throw new Error("Editorial review record does not match the source batch identity.");
 const practice=entry.independent_practice;
 const lessonSlug=lessonId.replace(/^ml-en\.stage1\./u,"").replace(/[^a-z0-9_-]/giu,"-");
 const block={type:"independent_practice" as const,id:"s1p-"+batchNumber+"-"+lessonSlug,title:"Try it independently",prompt_ml:practice.prompt_ml,learner_instruction_en:practice.learner_instruction_en,constraints:practice.constraints,feedback_policy:practice.feedback_policy};
 const parsed=learnerLessonContentSchema.safeParse({schema_version:1,blocks:[block]});
 if(!parsed.success)throw new Error("Approved independent practice does not satisfy the learner content contract.");
 return parsed.data.blocks[0] as Extract<LearnerLessonContent["blocks"][number],{type:"independent_practice"}>;
}

export function mapApprovedStageOneSpacedReview(batchInput:unknown,lessonId:string,reviewInput:unknown):Extract<LearnerLessonContent["blocks"][number],{type:"spaced_review"}>{
 const batch=batchSchema.parse(batchInput);
 const review=enrichmentReviewSchema.parse(reviewInput);
 const entry=batch.lessons.find(item=>item.lesson_id===lessonId);
 if(!entry)throw new Error("The requested lesson is not present in this enrichment batch.");
 if(review.lesson_id!==lessonId)throw new Error("Editorial review record does not match the requested lesson.");
 const batchNumber=review.source.match(/batch-(\d{2})/u)?.[1];
 if(!batchNumber||review.id!=="ml-en-stage1-enrichment-batch-"+batchNumber+"::"+lessonId||batch.content_id!=="ml-en-stage1-enrichment-batch-"+batchNumber||review.source!=="content/editorial/stage-one-enrichment-batch-"+batchNumber+".json")throw new Error("Editorial review record does not match the source batch identity.");
 const lessonSlug=lessonId.replace(/^ml-en\.stage1\./u,"").replace(/[^a-z0-9_-]/giu,"-");
 const block={type:"spaced_review" as const,id:"s1r-"+batchNumber+"-"+lessonSlug,title:"Review this later",prompt_ml:entry.spaced_review.prompt_ml,context:entry.spaced_review.context};
 const parsed=learnerLessonContentSchema.safeParse({schema_version:1,blocks:[block]});
 if(!parsed.success)throw new Error("Approved spaced review does not satisfy the learner content contract.");
 return parsed.data.blocks[0] as Extract<LearnerLessonContent["blocks"][number],{type:"spaced_review"}>;
}

export function appendApprovedStageOneIndependentPractice(contentInput:unknown,batchInput:unknown,lessonId:string,reviewInput:unknown):LearnerLessonContent{
 const content=projectLearnerLessonContent(contentInput);
 if(!content)throw new Error("Existing learner lesson content is invalid.");
 const block=mapApprovedStageOneIndependentPractice(batchInput,lessonId,reviewInput);
 const reviewBlock=mapApprovedStageOneSpacedReview(batchInput,lessonId,reviewInput);
 if(content.blocks.some(existing=>"id" in existing&&(existing.id===block.id||existing.id===reviewBlock.id)))throw new Error("Independent-practice or spaced-review block already exists in this lesson.");
 const combined=learnerLessonContentSchema.safeParse({...content,blocks:[...content.blocks,block,reviewBlock]});
 if(!combined.success)throw new Error("Combined learner lesson content failed validation.");
 return projectLearnerLessonContent(combined.data)!;
}
export function appendAllApprovedStageOneIndependentPractices(
 contentInput:unknown,
 sources:readonly {sourcePath:string;batch:unknown}[],
 registerInput:unknown
):LearnerLessonContent{
 const content=projectLearnerLessonContent(contentInput);
 if(!content)throw new Error("Existing learner lesson content is invalid.");
 const register=z.object({
  policy:z.object({learner_import_blocked_until_all_required_reviews_approved:z.literal(true)}),
  enrichment_reviews:z.array(z.unknown()).min(1),
  summary:z.object({enrichment_entry_count:z.number().int().positive()})
 }).parse(registerInput);
 if(register.summary.enrichment_entry_count!==register.enrichment_reviews.length)throw new Error("Enrichment review register summary does not match its entries.");
 // The review register policy is global: do not partially import a batch while any required enrichment review remains open.
 if(register.enrichment_reviews.some(candidate=>!candidate||typeof candidate!=="object"||(candidate as Record<string,unknown>).status!=="approved"||(candidate as Record<string,unknown>).decision!=="approved"))throw new Error("Stage 1 enrichment import is blocked until every required enrichment entry is approved.");
 const parsedReviews=register.enrichment_reviews.map(candidate=>enrichmentReviewSchema.parse(candidate));
 let projected=content;
 for(const review of parsedReviews){
  const source=sources.find(item=>item.sourcePath===review.source);
  if(!source)throw new Error("Approved enrichment review has no matching source batch.");
  projected=appendApprovedStageOneIndependentPractice(projected,source.batch,review.lesson_id,review);
 }
 return projected;
}

export type StageOneTutorCoachingError={learner_pattern:string;correction_en:string;explanation_ml:string;retry_prompt_ml:string};

/** Return approved tutor-only correction guidance separately from learner-visible lesson blocks. */
export function getApprovedStageOneTutorCoachingForLesson(
 lessonId:string,
 sources:readonly {sourcePath:string;batch:unknown}[],
 registerInput:unknown
):StageOneTutorCoachingError[]{
 const register=z.object({
  policy:z.object({learner_import_blocked_until_all_required_reviews_approved:z.literal(true)}),
  enrichment_reviews:z.array(z.unknown()).min(1),
  summary:z.object({enrichment_entry_count:z.number().int().positive()})
 }).parse(registerInput);
 if(register.summary.enrichment_entry_count!==register.enrichment_reviews.length)throw new Error("Enrichment review register summary does not match its entries.");
 if(register.enrichment_reviews.some(candidate=>!candidate||typeof candidate!=="object"||(candidate as Record<string,unknown>).status!=="approved"||(candidate as Record<string,unknown>).decision!=="approved"))throw new Error("Stage 1 enrichment import is blocked until every required enrichment entry is approved.");
 const reviews=register.enrichment_reviews.map(candidate=>enrichmentReviewSchema.parse(candidate)).filter(review=>review.lesson_id===lessonId).sort((left,right)=>left.source.localeCompare(right.source));
 const errors:StageOneTutorCoachingError[]=[];
 for(const review of reviews){
  const source=sources.find(item=>item.sourcePath===review.source);
  if(!source)throw new Error("Approved enrichment review has no matching source batch.");
  const batch=batchSchema.parse(source.batch);
  const entry=batch.lessons.find(item=>item.lesson_id===lessonId);
  const batchNumber=review.source.match(/batch-(\\d{2})/u)?.[1];
  if(!entry||!batchNumber||review.id!=="ml-en-stage1-enrichment-batch-"+batchNumber+"::"+lessonId||batch.content_id!=="ml-en-stage1-enrichment-batch-"+batchNumber||review.source!=="content/editorial/stage-one-enrichment-batch-"+batchNumber+".json")throw new Error("Editorial review record does not match the source batch identity.");
  errors.push(...entry.common_errors);
 }
 return errors.slice(0,18);
}

export function appendApprovedStageOneIndependentPracticeForLesson(
 contentInput:unknown,
 lessonId:string,
 sources:readonly {sourcePath:string;batch:unknown}[],
 registerInput:unknown
):LearnerLessonContent{
 const register=z.object({
  policy:z.object({learner_import_blocked_until_all_required_reviews_approved:z.literal(true)}),
  enrichment_reviews:z.array(z.unknown()).min(1),
  summary:z.object({enrichment_entry_count:z.number().int().positive()})
 }).parse(registerInput);
 if(register.summary.enrichment_entry_count!==register.enrichment_reviews.length)throw new Error("Enrichment review register summary does not match its entries.");
 if(register.enrichment_reviews.some(candidate=>!candidate||typeof candidate!=="object"||(candidate as Record<string,unknown>).status!=="approved"||(candidate as Record<string,unknown>).decision!=="approved"))throw new Error("Stage 1 enrichment import is blocked until every required enrichment entry is approved.");
 const matches=register.enrichment_reviews.map(candidate=>enrichmentReviewSchema.parse(candidate)).filter(review=>review.lesson_id===lessonId).sort((left,right)=>left.source.localeCompare(right.source));
 let projected=projectLearnerLessonContent(contentInput);
 if(!projected)throw new Error("Existing learner lesson content is invalid.");
 for(const review of matches){
  const source=sources.find(item=>item.sourcePath===review.source);
  if(!source)throw new Error("Approved enrichment review has no matching source batch.");
  projected=appendApprovedStageOneIndependentPractice(projected,source.batch,lessonId,review);
 }
 return projected;
}
