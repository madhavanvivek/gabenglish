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

export type GabrooLocalMicrophoneTestReadiness = {
 consentGranted:boolean;
 voiceSessionReady:boolean;
 localOperationBusy:boolean;
 localRecordingExists:boolean;
 transcriptionOperationBusy:boolean;
 transcriptionRecordingExists:boolean;
 transcriptionUploadInFlight:boolean;
};

/** Keep the local-only microphone test mutually exclusive with transcription. */
export function canStartGabrooLocalMicrophoneTest(
 readiness:GabrooLocalMicrophoneTestReadiness
):boolean{
 return readiness.consentGranted&&readiness.voiceSessionReady&&
  !readiness.localOperationBusy&&!readiness.localRecordingExists&&
  !readiness.transcriptionOperationBusy&&!readiness.transcriptionRecordingExists&&
  !readiness.transcriptionUploadInFlight;
}
