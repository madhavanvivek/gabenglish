/** A transcription opt-in belongs to one conversation and must not cross a conversation switch. */
export function shouldResetGabrooTranscriptionConsent(previousConversationId:string|null,nextConversationId:string|null):boolean{
 return previousConversationId!==nextConversationId;
}

export type GabrooTranscriptionCaptureReadiness = {
 hasConversation:boolean;
 consentGranted:boolean;
 recognitionAvailable:boolean;
 microphonePermissionGranted:boolean;
 operationBusy:boolean;
 recordingExists:boolean;
 uploadInFlight:boolean;
 cleanupPending:boolean;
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
  !readiness.uploadInFlight&&!readiness.cleanupPending;
}

export type GabrooLocalMicrophoneTestReadiness = {
 consentGranted:boolean;
 voiceSessionReady:boolean;
 localOperationBusy:boolean;
 localRecordingExists:boolean;
 transcriptionOperationBusy:boolean;
 transcriptionRecordingExists:boolean;
 transcriptionUploadInFlight:boolean;
 transcriptionCleanupPending:boolean;
};

/** Keep the local-only microphone test mutually exclusive with transcription. */
export function canStartGabrooLocalMicrophoneTest(
 readiness:GabrooLocalMicrophoneTestReadiness
):boolean{
 return readiness.consentGranted&&readiness.voiceSessionReady&&
  !readiness.localOperationBusy&&!readiness.localRecordingExists&&
  !readiness.transcriptionOperationBusy&&!readiness.transcriptionRecordingExists&&
  !readiness.transcriptionUploadInFlight&&!readiness.transcriptionCleanupPending;
}

export type GabrooTranscriptionResourceRefs<T> = {
 recording:{current:T|null};
 uri:{current:string|null};
 conversationId:{current:string|null};
};

/** Detach screen-owned transcription resources before asynchronous blur cleanup. */
export function takeGabrooTranscriptionResources<T>(
 refs:GabrooTranscriptionResourceRefs<T>
):{recording:T|null;uri:string|null;conversationId:string|null}{
 const resources={
  recording:refs.recording.current,
  uri:refs.uri.current,
  conversationId:refs.conversationId.current
 };
 refs.recording.current=null;
 refs.uri.current=null;
 refs.conversationId.current=null;
 return resources;
}


/** Serialize asynchronous transcription cleanup across blur and user retry paths. */
export async function withGabrooTranscriptionCleanupLock<T>(
 lock:{current:boolean},
 cleanup:()=>Promise<T>
):Promise<{acquired:boolean;result?:T}>{
 if(lock.current)return {acquired:false};
 lock.current=true;
 try{return {acquired:true,result:await cleanup()};}
 finally{lock.current=false;}
}

export type GabrooTranscriptionCaptureContext = {
 captureConversationId:string;
 currentConversationId:string|null;
 captureFocusGeneration:number;
 currentFocusGeneration:number;
 screenFocused:boolean;
 appActive:boolean;
};

/** Reject a native recording that resolves after its conversation or screen session has ended. */
export function isGabrooTranscriptionCaptureCurrent(
 context:GabrooTranscriptionCaptureContext
):boolean{
 return context.captureConversationId===context.currentConversationId&&
  context.captureFocusGeneration===context.currentFocusGeneration&&
  context.screenFocused&&context.appActive;
}


export type GabrooAbandonedTranscriptionRecording = {
 setOnRecordingStatusUpdate(callback:null):void;
 stopAndUnloadAsync():Promise<unknown>;
 getURI():string|null;
};

/** Best-effort cleanup for a native recording created after its screen became stale. */
export async function cleanupAbandonedGabrooTranscriptionStart(args:{
 recording:GabrooAbandonedTranscriptionRecording;
 captureConversationId:string;
 conversationIdRef:{current:string|null};
 deleteTemporaryFile:(uri:string)=>Promise<unknown>;
 resetAudioMode:()=>Promise<unknown>;
}):Promise<GabrooTranscriptionRecordingCleanupResult>{
 if(args.conversationIdRef.current===args.captureConversationId)args.conversationIdRef.current=null;
 return cleanupGabrooTranscriptionRecording({
  recording:args.recording,
  fallbackUri:null,
  deleteTemporaryFile:args.deleteTemporaryFile,
  resetAudioMode:args.resetAudioMode
 });
}

/** Keep a previously known file URI available when a later native URI read fails. */
export function retainGabrooTranscriptionCleanupUri(
 uriRef:{current:string|null},
 fallbackUri:string|null
):string|null{
 if(!uriRef.current&&fallbackUri)uriRef.current=fallbackUri;
 return uriRef.current;
}

export type GabrooTranscriptionRecordingCleanupResult = {
 statusCallbackDetached:boolean;
 recordingStopped:boolean;
 temporaryFileDeleted:boolean;
 audioModeRestored:boolean;
 retainedUri:string|null;
};

/** Clean up a detached transcription recording without letting one failed native
 * operation prevent the remaining resource-release steps. Preserve a URI when
 * deletion fails so the caller can offer a deliberate retry. */
type GabrooTranscriptionRecordingCleanupProgress = {
 statusCallbackDetached:boolean;
 recordingStopped:boolean;
 uri:string|null;
 finalUriReadSucceeded:boolean;
 temporaryFileDeleted:boolean;
 audioModeRestored:boolean;
};
const transcriptionRecordingCleanupProgress = new WeakMap<object,GabrooTranscriptionRecordingCleanupProgress>();

export async function cleanupGabrooTranscriptionRecording(args:{
 recording:GabrooAbandonedTranscriptionRecording;
 fallbackUri:string|null;
 deleteTemporaryFile:(uri:string)=>Promise<unknown>;
 resetAudioMode:()=>Promise<unknown>;
}):Promise<GabrooTranscriptionRecordingCleanupResult>{
 let progress=transcriptionRecordingCleanupProgress.get(args.recording as object);
 if(!progress){
  progress={statusCallbackDetached:false,recordingStopped:false,uri:args.fallbackUri,finalUriReadSucceeded:false,temporaryFileDeleted:false,audioModeRestored:false};
  transcriptionRecordingCleanupProgress.set(args.recording as object,progress);
 }else if(!progress.uri&&args.fallbackUri&&!progress.temporaryFileDeleted){
  progress.uri=args.fallbackUri;
 }
 if(!progress.statusCallbackDetached){
  try{args.recording.setOnRecordingStatusUpdate(null);progress.statusCallbackDetached=true;}catch{}
 }
 if(!progress.uri&&!progress.finalUriReadSucceeded){
  try{const currentUri=args.recording.getURI();if(currentUri)progress.uri=currentUri;}catch{}
 }
 if(!progress.recordingStopped){
  try{await args.recording.stopAndUnloadAsync();progress.recordingStopped=true;}catch{}
 }
 if(!progress.finalUriReadSucceeded){
  try{const currentUri=args.recording.getURI();progress.finalUriReadSucceeded=true;if(currentUri)progress.uri=currentUri;}catch{}
 }
 if(!progress.temporaryFileDeleted){
  if(progress.uri){
   try{await args.deleteTemporaryFile(progress.uri);progress.temporaryFileDeleted=true;}catch{}
  }else{
   progress.temporaryFileDeleted=progress.finalUriReadSucceeded;
  }
 }
 if(!progress.audioModeRestored){
  try{await args.resetAudioMode();progress.audioModeRestored=true;}catch{}
 }
 const result={statusCallbackDetached:progress.statusCallbackDetached,recordingStopped:progress.recordingStopped,temporaryFileDeleted:progress.temporaryFileDeleted,audioModeRestored:progress.audioModeRestored,retainedUri:progress.temporaryFileDeleted?null:progress.uri};
 if(result.statusCallbackDetached&&result.recordingStopped&&result.temporaryFileDeleted&&result.audioModeRestored)transcriptionRecordingCleanupProgress.delete(args.recording as object);
 return result;
}

export type GabrooLocalCaptureCleanupResult = {
 statusCallbackDetached:boolean;
 recordingStopped:boolean;
 temporaryFileDeleted:boolean;
 audioModeRestored:boolean;
};

/** Report whether a local-only microphone test was actually released and deleted. */
type GabrooLocalCaptureCleanupProgress = {
 statusCallbackDetached:boolean;
 recordingStopped:boolean;
 uri:string|null;
 finalUriReadSucceeded:boolean;
 temporaryFileDeleted:boolean;
 audioModeRestored:boolean;
};
const localCaptureCleanupProgress = new WeakMap<object,GabrooLocalCaptureCleanupProgress>();

export async function cleanupGabrooLocalMicrophoneTestRecording(args:{
 recording:GabrooAbandonedTranscriptionRecording;
 deleteTemporaryFile:(uri:string)=>Promise<unknown>;
 resetAudioMode:()=>Promise<unknown>;
}):Promise<GabrooLocalCaptureCleanupResult>{
 let progress=localCaptureCleanupProgress.get(args.recording as object);
 if(!progress){
  progress={statusCallbackDetached:false,recordingStopped:false,uri:null,finalUriReadSucceeded:false,temporaryFileDeleted:false,audioModeRestored:false};
  localCaptureCleanupProgress.set(args.recording as object,progress);
 }
 if(!progress.statusCallbackDetached){
  try{args.recording.setOnRecordingStatusUpdate(null);progress.statusCallbackDetached=true;}catch{}
 }
 if(!progress.uri){
  try{progress.uri=args.recording.getURI();}catch{}
 }
 if(!progress.recordingStopped){
  try{await args.recording.stopAndUnloadAsync();progress.recordingStopped=true;}catch{}
 }
 if(!progress.finalUriReadSucceeded){
  try{const finalUri=args.recording.getURI();progress.finalUriReadSucceeded=true;if(finalUri)progress.uri=finalUri;}catch{}
 }
 if(!progress.temporaryFileDeleted){
  if(progress.uri){
   try{await args.deleteTemporaryFile(progress.uri);progress.temporaryFileDeleted=true;}catch{}
  }else{
   progress.temporaryFileDeleted=progress.finalUriReadSucceeded;
  }
 }
 if(!progress.audioModeRestored){
  try{await args.resetAudioMode();progress.audioModeRestored=true;}catch{}
 }
 const result={statusCallbackDetached:progress.statusCallbackDetached,recordingStopped:progress.recordingStopped,temporaryFileDeleted:progress.temporaryFileDeleted,audioModeRestored:progress.audioModeRestored};
 if(Object.values(result).every(Boolean))localCaptureCleanupProgress.delete(args.recording as object);
 return result;
}

/** Restore the shared audio session and report failure so callers can offer retry. */
export async function restoreGabrooAudioMode(resetAudioMode:()=>Promise<unknown>):Promise<boolean>{
 try{await resetAudioMode();return true;}catch{return false;}
}

/** Release an orphaned temporary audio file and restore the shared audio session. */
export type GabrooTranscriptionAudioCleanupResult = {
 temporaryFileDeleted:boolean;
 audioModeRestored:boolean;
};

/** Report cleanup outcomes so callers can retain a URI when deletion fails. */
export async function cleanupGabrooTranscriptionAudioFile(args:{
 uri:string;
 deleteTemporaryFile:(uri:string)=>Promise<unknown>;
 resetAudioMode:()=>Promise<unknown>;
}):Promise<GabrooTranscriptionAudioCleanupResult>{
 let temporaryFileDeleted=false;
 let audioModeRestored=false;
 try{await args.deleteTemporaryFile(args.uri);temporaryFileDeleted=true;}catch{}
 try{await args.resetAudioMode();audioModeRestored=true;}catch{}
 return {temporaryFileDeleted,audioModeRestored};
}


/** Acquire the cleanup lock before detaching screen-owned resources. If another
 * cleanup is active, the refs remain intact for the next deliberate retry. */
export async function withGabrooTranscriptionResourcesCleanupLock<T, R>(
 lock:{current:boolean},
 refs:GabrooTranscriptionResourceRefs<T>,
 cleanup:(resources:{recording:T|null;uri:string|null;conversationId:string|null})=>Promise<R>
):Promise<{acquired:boolean;result?:R}>{
 return withGabrooTranscriptionCleanupLock(lock,async()=>{
  const resources=takeGabrooTranscriptionResources(refs);
  try{return await cleanup(resources);}
  catch(error){
   // A thrown cleanup must not orphan the detached native recording or file.
   // Preserve any newer resource already attached by a subsequent operation.
   if(refs.recording.current===null)refs.recording.current=resources.recording;
   if(refs.uri.current===null)refs.uri.current=resources.uri;
   if(refs.conversationId.current===null)refs.conversationId.current=resources.conversationId;
   throw error;
  }
 });
}

/** A local microphone recording created after blur/background must be discarded. */
export function shouldCleanupGabrooLocalMicrophoneTestAfterStartup(args:{
 recordingExists:boolean;
 screenFocused:boolean;
 appActive:boolean;
}):boolean{
 return args.recordingExists&&(!args.screenFocused||!args.appActive);
}
