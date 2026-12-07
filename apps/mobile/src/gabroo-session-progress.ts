export type GabrooSessionProgressMessage={role:"user"|"assistant";content:string};
export type GabrooLearningDirection="ml_to_en"|"en_to_ml";

export type GabrooSessionProgress={
  learnerTurnCount:number;
  latestLearnerMessage:string;
  targetLanguageLabel:"English practice"|"Malayalam practice";
};

/**
 * Summarises only observable participation in this conversation.
 * A message turn is not necessarily a distinct exercise attempt.
 * It deliberately makes no claim about correctness, fluency, progress level or mastery.
 */
export function buildGabrooSessionProgress(messages:GabrooSessionProgressMessage[],learningDirection:GabrooLearningDirection):GabrooSessionProgress|null{
  const learnerMessages=messages.filter(message=>message.role==="user"&&typeof message.content==="string"&&message.content.trim().length>0);
  const latest=learnerMessages[learnerMessages.length-1];
  if(!latest)return null;
  return {
    learnerTurnCount:learnerMessages.length,
    latestLearnerMessage:latest.content.trim().slice(0,180),
    targetLanguageLabel:learningDirection==="ml_to_en"?"English practice":"Malayalam practice"
  };
}
