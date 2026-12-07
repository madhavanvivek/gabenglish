export type GabrooVoiceRecoveryStatus=410|428;

export type GabrooVoiceRecovery={
 draft:string;
 message:string;
 clearVoiceConfirmation:true;
};

/** Preserve learner-authored text when a voice receipt can no longer authorize a turn. */
export function recoverGabrooVoiceAttempt(status:GabrooVoiceRecoveryStatus,text:string):GabrooVoiceRecovery{
 return {
  draft:text,
  clearVoiceConfirmation:true,
  message:status===428
   ?"This lesson requires a verified spoken attempt. Your text has been preserved; record and review a fresh spoken answer before sending."
   :"Your voice confirmation expired or was already used. Your reviewed text has been preserved; record and review a fresh spoken answer before sending."
 };
}
