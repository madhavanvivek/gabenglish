export type GabrooTranscriptSubmissionReadiness = {
 voiceConsent: boolean;
 transcriptionConsent: boolean;
 conversationActive: boolean;
 transcriptVerified: boolean;
 voiceReceiptAvailable: boolean;
 reviewedText: string;
 busy: boolean;
 persistenceInFlight: boolean;
};

export function canSubmitGabrooReviewedTranscript(readiness:GabrooTranscriptSubmissionReadiness):boolean {
 return readiness.voiceConsent
  && readiness.transcriptionConsent
  && readiness.conversationActive
  && readiness.transcriptVerified
  && readiness.voiceReceiptAvailable
  && readiness.reviewedText.trim().length>0
  && !readiness.busy
  && !readiness.persistenceInFlight;
}
