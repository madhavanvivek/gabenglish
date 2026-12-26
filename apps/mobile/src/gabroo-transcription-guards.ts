export type GabrooTranscriptionCaptureReadiness = {
 hasConversation:boolean;
 consentGranted:boolean;
 recognitionAvailable:boolean;
 microphonePermissionGranted:boolean;
 operationBusy:boolean;
 recordingExists:boolean;
 uploadInFlight:boolean;
};

/**
 * Do not open a second microphone capture while an earlier recording or
 * transcription upload still owns the voice-session resources.
 */
export function canStartGabrooTranscriptionCapture(
 readiness:GabrooTranscriptionCaptureReadiness
):boolean{
 return readiness.hasConversation&&readiness.consentGranted&&readiness.recognitionAvailable&&
  readiness.microphonePermissionGranted&&!readiness.operationBusy&&!readiness.recordingExists&&
  !readiness.uploadInFlight;
}
