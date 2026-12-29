import type {PoolClient} from "pg";

export type VerifiedGabrooSpeakingTurn={
 learnerId:string;
 learningSessionId:string;
 learnerTranscript:string;
 gabrooReply:string;
 inputLanguage:"ml"|"en"|"mixed"|"unknown";
 supportLanguage:"ml"|"en";
};

/**
 * Persist a learner-confirmed, voice-recognized turn in its lesson-bound speaking
 * session. Call only after the voice receipt has been locked and validated in the
 * same transaction that saves the Gabroo messages. This is practice history only;
 * it does not create Stage 1 assessment evidence or mark a lesson complete.
 */
export async function recordVerifiedGabrooSpeakingTurn(client:PoolClient,input:VerifiedGabrooSpeakingTurn):Promise<void>{
 // Validate runtime values before acquiring locks or writing learner history.
 const identityValues=[input.learnerId,input.learningSessionId];
 if(identityValues.some(value=>typeof value!=="string"||!value.trim()))throw new Error("Lesson speaking session identity is unavailable");
 const textValues=[input.learnerTranscript,input.gabrooReply];
 if(textValues.some(value=>typeof value!=="string"||!value.trim()))throw new Error("Lesson speaking turn text is unavailable");
 if(!["ml","en","mixed","unknown"].includes(input.inputLanguage)||!["ml","en"].includes(input.supportLanguage))throw new Error("Lesson speaking turn language is unsupported");
 const active=await client.query<{id:string}>(
  "SELECT id FROM speaking_sessions WHERE id=$1 AND user_id=$2 AND activity_type='speaking' AND status='active' FOR UPDATE",
  [input.learningSessionId,input.learnerId]
 );
 if(!active.rows[0])throw new Error("Lesson speaking session is not active");
 const next=await client.query<{sequence_number:number}>(
  "SELECT COALESCE(MAX(sequence_number),0)+1 AS sequence_number FROM speaking_turns WHERE session_id=$1",
  [input.learningSessionId]
 );
 const sequenceNumber=next.rows[0]?.sequence_number;
 if(typeof sequenceNumber!=="number"||!Number.isInteger(sequenceNumber)||sequenceNumber<1)throw new Error("Lesson speaking turn sequence is unavailable");
 await client.query(
  "INSERT INTO speaking_turns(session_id,sequence_number,input_text,output_text,input_language,output_language) VALUES($1,$2,$3,$4,$5,$6)",
  [input.learningSessionId,sequenceNumber,input.learnerTranscript,input.gabrooReply,input.inputLanguage,input.supportLanguage]
 );
}
