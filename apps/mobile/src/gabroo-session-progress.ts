export type GabrooSessionProgressMessage={role:"user"|"assistant";content:string};

export type GabrooSessionProgress={
  learnerAttemptCount:number;
  latestLearnerMessage:string;
};

/**
 * Summarises only observable participation in this conversation.
 * It deliberately makes no claim about correctness, fluency, progress level or mastery.
 */
export function buildGabrooSessionProgress(messages:GabrooSessionProgressMessage[]):GabrooSessionProgress|null{
  const learnerMessages=messages.filter(message=>message.role==="user"&&typeof message.content==="string"&&message.content.trim().length>0);
  const latest=learnerMessages[learnerMessages.length-1];
  if(!latest)return null;
  return {
    learnerAttemptCount:learnerMessages.length,
    latestLearnerMessage:latest.content.trim().slice(0,180)
  };
}
