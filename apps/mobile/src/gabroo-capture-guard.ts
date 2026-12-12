export interface GabrooCaptureStartConditions {
 consentGranted:boolean;
 permissionGranted:boolean;
 sessionReady:boolean;
 appActive:boolean;
 screenFocused:boolean;
 operationInFlight:boolean;
 recordingExists:boolean;
 transcriptionRecordingExists:boolean;
 transcriptionUriExists:boolean;
}

/** Fail closed unless the learner, permission, app lifecycle and recorder are all ready. */
export function shouldStartGabrooCapture(conditions:GabrooCaptureStartConditions):boolean {
 return conditions.consentGranted
  && conditions.permissionGranted
  && conditions.sessionReady
  && conditions.appActive
  && conditions.screenFocused
  && !conditions.operationInFlight
  && !conditions.recordingExists
  && !conditions.transcriptionRecordingExists
  && !conditions.transcriptionUriExists;
}
