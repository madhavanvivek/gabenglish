import {describe,expect,it,vi} from "vitest";
import {
 canStartGabrooLocalMicrophoneTest,
 cleanupAbandonedGabrooTranscriptionStart,
 cleanupGabrooTranscriptionRecording,
 cleanupGabrooTranscriptionAudioFile,
 cleanupGabrooLocalMicrophoneTestRecording,
 canStartGabrooTranscriptionCapture,
 shouldResetGabrooTranscriptionConsent,
 isGabrooTranscriptionCaptureCurrent,
 retainGabrooTranscriptionCleanupUri,
 restoreGabrooAudioMode,
 shouldCleanupGabrooLocalMicrophoneTestAfterStartup,
 takeGabrooTranscriptionResources,
 withGabrooTranscriptionCleanupLock,
 withGabrooTranscriptionResourcesCleanupLock,
 type GabrooLocalMicrophoneTestReadiness,
 type GabrooTranscriptionCaptureReadiness
} from "./gabroo-transcription-guards.js";

describe("Gabroo transcription consent scope",()=>{
 it("resets consent when the learner changes conversations",()=>{
  expect(shouldResetGabrooTranscriptionConsent("conversation-1","conversation-2")).toBe(true);
 });
 it("resets consent when leaving a conversation",()=>{
  expect(shouldResetGabrooTranscriptionConsent("conversation-1",null)).toBe(true);
 });
 it("does not reset consent when the active conversation is unchanged",()=>{
  expect(shouldResetGabrooTranscriptionConsent("conversation-1","conversation-1")).toBe(false);
 });
});

const ready:GabrooTranscriptionCaptureReadiness={
 hasConversation:true,consentGranted:true,recognitionAvailable:true,
 microphonePermissionGranted:true,operationBusy:false,recordingExists:false,uploadInFlight:false,cleanupPending:false
};

describe("Gabroo transcription capture guard",()=>{
 it("allows a new capture when the session is ready and no prior work owns the audio",()=>{
  expect(canStartGabrooTranscriptionCapture(ready)).toBe(true);
 });
 it.each([
  ["no active conversation",{hasConversation:false}],
  ["consent withdrawn",{consentGranted:false}],
  ["recognition unavailable",{recognitionAvailable:false}],
  ["microphone permission missing",{microphonePermissionGranted:false}],
  ["capture operation busy",{operationBusy:true}],
  ["an existing recording still owns the microphone",{recordingExists:true}],
  ["a previous transcription upload is still unresolved",{uploadInFlight:true}],
  ["temporary audio or native recording cleanup is unresolved",{cleanupPending:true}]
 ] as const)("blocks capture when %s",(_reason,override)=>{
  expect(canStartGabrooTranscriptionCapture({...ready,...override})).toBe(false);
 });
});

const localReady:GabrooLocalMicrophoneTestReadiness={
 consentGranted:true,voiceSessionReady:true,localOperationBusy:false,localRecordingExists:false,
 transcriptionOperationBusy:false,transcriptionRecordingExists:false,transcriptionUploadInFlight:false,transcriptionCleanupPending:false
};


describe("Gabroo local microphone startup interruption",()=>{
 it("requests cleanup when native recording creation resolves after the screen blurs",()=>{
  expect(shouldCleanupGabrooLocalMicrophoneTestAfterStartup({recordingExists:true,screenFocused:false,appActive:true})).toBe(true);
 });
 it("requests cleanup when native recording creation resolves after the app backgrounds",()=>{
  expect(shouldCleanupGabrooLocalMicrophoneTestAfterStartup({recordingExists:true,screenFocused:true,appActive:false})).toBe(true);
 });
 it("does not request interruption cleanup while the recording belongs to the active screen",()=>{
  expect(shouldCleanupGabrooLocalMicrophoneTestAfterStartup({recordingExists:true,screenFocused:true,appActive:true})).toBe(false);
 });
 it("does not request cleanup when native recording creation did not produce a recording",()=>{
  expect(shouldCleanupGabrooLocalMicrophoneTestAfterStartup({recordingExists:false,screenFocused:false,appActive:false})).toBe(false);
 });
});

describe("Gabroo local microphone-test guard",()=>{
 it("allows a local test when no transcription operation owns the audio resources",()=>{
  expect(canStartGabrooLocalMicrophoneTest(localReady)).toBe(true);
 });
 it.each([
  ["local consent is absent",{consentGranted:false}],
  ["voice session is not ready",{voiceSessionReady:false}],
  ["another local capture operation is starting",{localOperationBusy:true}],
  ["a local recording already exists",{localRecordingExists:true}],
  ["transcription capture or stop is in progress",{transcriptionOperationBusy:true}],
  ["a transcription recording or review file exists",{transcriptionRecordingExists:true}],
  ["a transcription upload is unresolved",{transcriptionUploadInFlight:true}],
  ["transcription cleanup is unresolved",{transcriptionCleanupPending:true}]
 ] as const)("blocks the local test when %s",(_reason,override)=>{
  expect(canStartGabrooLocalMicrophoneTest({...localReady,...override})).toBe(false);
 });
});


describe("Gabroo transcription resource cleanup",()=>{
 it("detaches the recording, temporary URI and conversation before async blur cleanup",()=>{
  const refs={
   recording:{current:{id:"recording-1"}},
   uri:{current:"file:///temporary/gabroo.m4a"},
   conversationId:{current:"conversation-1"}
  };
  expect(takeGabrooTranscriptionResources(refs)).toEqual({
   recording:{id:"recording-1"},
   uri:"file:///temporary/gabroo.m4a",
   conversationId:"conversation-1"
  });
  expect(refs).toEqual({
   recording:{current:null},
   uri:{current:null},
   conversationId:{current:null}
  });
 });
});

describe("Gabroo pending transcription startup",()=>{
 const current={
  captureConversationId:"conversation-1",currentConversationId:"conversation-1",
  captureFocusGeneration:4,currentFocusGeneration:4,screenFocused:true,appActive:true
 };
 it("accepts a native recording created for the still-current focused conversation",()=>{
  expect(isGabrooTranscriptionCaptureCurrent(current)).toBe(true);
 });
 it.each([
  ["the learner switched conversations",{currentConversationId:"conversation-2"}],
  ["the screen focus generation changed",{currentFocusGeneration:5}],
  ["the Gabroo screen blurred",{screenFocused:false}],
  ["the app moved to the background",{appActive:false}]
 ] as const)("rejects a late native recording when %s",(_reason,override)=>{
  expect(isGabrooTranscriptionCaptureCurrent({...current,...override})).toBe(false);
 });
});


describe("Gabroo transcription cleanup URI retention",()=>{
 it("retains the URI captured before native stop when the later URI read fails",()=>{
  const uriRef={current:null as string|null};
  expect(retainGabrooTranscriptionCleanupUri(uriRef,"file:///temporary/known-before-stop.m4a")).toBe("file:///temporary/known-before-stop.m4a");
  expect(uriRef.current).toBe("file:///temporary/known-before-stop.m4a");
 });
 it("does not overwrite a newer URI already owned by the ref",()=>{
  const uriRef={current:"file:///temporary/current.m4a"};
  expect(retainGabrooTranscriptionCleanupUri(uriRef,"file:///temporary/older.m4a")).toBe("file:///temporary/current.m4a");
 });
});

describe("Gabroo abandoned transcription startup cleanup",()=>{
 it("detaches the conversation, unloads the late recording, deletes its file and restores audio mode",async()=>{
  const order:string[]=[];
  const conversationIdRef={current:"conversation-1"};
  const recording={
   setOnRecordingStatusUpdate:(callback:null)=>{expect(callback).toBeNull();order.push("detach-status");},
   stopAndUnloadAsync:async()=>{order.push("unload");},
   getURI:()=>{order.push("get-uri");return "file:///temporary/late-gabroo.m4a";}
  };
  await expect(cleanupAbandonedGabrooTranscriptionStart({
   recording,captureConversationId:"conversation-1",conversationIdRef,
   deleteTemporaryFile:async uri=>{expect(uri).toBe("file:///temporary/late-gabroo.m4a");order.push("delete-file");},
   resetAudioMode:async()=>{order.push("reset-audio");}
  })).resolves.toEqual({statusCallbackDetached:true,recordingStopped:true,temporaryFileDeleted:true,audioModeRestored:true,retainedUri:null});
  expect(conversationIdRef.current).toBeNull();
  expect(order).toEqual(["detach-status","get-uri","unload","get-uri","delete-file","reset-audio"]);
 });

 it("restores audio mode even when native unload and temporary-file deletion fail",async()=>{
  const conversationIdRef={current:"conversation-1"};
  const resetAudioMode=vi.fn(async()=>undefined);
  await expect(cleanupAbandonedGabrooTranscriptionStart({
   recording:{
    setOnRecordingStatusUpdate:()=>{throw new Error("callback detach failed");},
    stopAndUnloadAsync:async()=>{throw new Error("native unload failed");},
    getURI:()=>"file:///temporary/late-gabroo.m4a"
   },
   captureConversationId:"conversation-1",conversationIdRef,
   deleteTemporaryFile:async()=>{throw new Error("file cleanup failed");},
   resetAudioMode
  })).resolves.toEqual({statusCallbackDetached:false,recordingStopped:false,temporaryFileDeleted:false,audioModeRestored:true,retainedUri:"file:///temporary/late-gabroo.m4a"});
  expect(conversationIdRef.current).toBeNull();
  expect(resetAudioMode).toHaveBeenCalledOnce();
 });
});


 it("does not clear a newer conversation association while cleaning an older late recording",async()=>{
  const conversationIdRef={current:"conversation-2"};
  await cleanupAbandonedGabrooTranscriptionStart({
   recording:{
    setOnRecordingStatusUpdate:()=>undefined,
    stopAndUnloadAsync:async()=>undefined,
    getURI:()=>null
   },
   captureConversationId:"conversation-1",conversationIdRef,
   deleteTemporaryFile:async()=>undefined,
   resetAudioMode:async()=>undefined
  });
  expect(conversationIdRef.current).toBe("conversation-2");
 });

describe("Gabroo transcription blur cleanup",()=>{
 it("continues unloading, deleting and restoring audio when callback detachment and URI reads throw",async()=>{
  const order:string[]=[];
  const resetAudioMode=vi.fn(async()=>{order.push("reset-audio");});
  const result=await cleanupGabrooTranscriptionRecording({
   recording:{
    setOnRecordingStatusUpdate:()=>{order.push("detach-status");throw new Error("callback detach failed");},
    stopAndUnloadAsync:async()=>{order.push("unload");},
    getURI:()=>{order.push("get-uri");throw new Error("URI unavailable");}
   },
   fallbackUri:"file:///temporary/fallback.m4a",
   deleteTemporaryFile:async uri=>{expect(uri).toBe("file:///temporary/fallback.m4a");order.push("delete-file");},
   resetAudioMode
  });
  expect(result).toEqual({statusCallbackDetached:false,recordingStopped:true,temporaryFileDeleted:true,audioModeRestored:true,retainedUri:null});
  expect(order).toEqual(["detach-status","unload","get-uri","delete-file","reset-audio"]);
  expect(resetAudioMode).toHaveBeenCalledOnce();
 });

 it("retries temporary-file deletion without unloading a stopped transcription recording twice",async()=>{
  const setOnRecordingStatusUpdate=vi.fn();
  const stopAndUnloadAsync=vi.fn(async()=>undefined);
  const getURI=vi.fn(()=> "file:///temporary/retry-transcription.m4a");
  const deleteTemporaryFile=vi.fn().mockRejectedValueOnce(new Error("file is locked")).mockResolvedValueOnce(undefined);
  const resetAudioMode=vi.fn(async()=>undefined);
  const recording={setOnRecordingStatusUpdate,stopAndUnloadAsync,getURI};
  await expect(cleanupGabrooTranscriptionRecording({recording,fallbackUri:null,deleteTemporaryFile,resetAudioMode})).resolves.toEqual({
   statusCallbackDetached:true,recordingStopped:true,temporaryFileDeleted:false,audioModeRestored:true,retainedUri:"file:///temporary/retry-transcription.m4a"
  });
  await expect(cleanupGabrooTranscriptionRecording({recording,fallbackUri:"file:///temporary/retry-transcription.m4a",deleteTemporaryFile,resetAudioMode})).resolves.toEqual({
   statusCallbackDetached:true,recordingStopped:true,temporaryFileDeleted:true,audioModeRestored:true,retainedUri:null
  });
  expect(setOnRecordingStatusUpdate).toHaveBeenCalledOnce();
  expect(stopAndUnloadAsync).toHaveBeenCalledOnce();
  expect(deleteTemporaryFile).toHaveBeenCalledTimes(2);
  expect(resetAudioMode).toHaveBeenCalledOnce();
 });
 it("retries callback detachment without repeating successful transcription stop, deletion or audio reset",async()=>{
  const setOnRecordingStatusUpdate=vi.fn().mockImplementationOnce(()=>{throw new Error("detach failed");}).mockImplementation(()=>undefined);
  const stopAndUnloadAsync=vi.fn(async()=>undefined);
  const deleteTemporaryFile=vi.fn(async()=>undefined);
  const resetAudioMode=vi.fn(async()=>undefined);
  const recording={setOnRecordingStatusUpdate,stopAndUnloadAsync,getURI:()=> "file:///temporary/retry-transcription-callback.m4a"};
  await expect(cleanupGabrooTranscriptionRecording({recording,fallbackUri:null,deleteTemporaryFile,resetAudioMode})).resolves.toEqual({
   statusCallbackDetached:false,recordingStopped:true,temporaryFileDeleted:true,audioModeRestored:true,retainedUri:null
  });
  await expect(cleanupGabrooTranscriptionRecording({recording,fallbackUri:null,deleteTemporaryFile,resetAudioMode})).resolves.toEqual({
   statusCallbackDetached:true,recordingStopped:true,temporaryFileDeleted:true,audioModeRestored:true,retainedUri:null
  });
  expect(setOnRecordingStatusUpdate).toHaveBeenCalledTimes(2);
  expect(stopAndUnloadAsync).toHaveBeenCalledOnce();
  expect(deleteTemporaryFile).toHaveBeenCalledOnce();
  expect(resetAudioMode).toHaveBeenCalledOnce();
 });

 it("retries audio restoration without repeating successful transcription cleanup",async()=>{
  const setOnRecordingStatusUpdate=vi.fn();
  const stopAndUnloadAsync=vi.fn(async()=>undefined);
  const deleteTemporaryFile=vi.fn(async()=>undefined);
  const resetAudioMode=vi.fn().mockRejectedValueOnce(new Error("audio reset failed")).mockResolvedValueOnce(undefined);
  const recording={setOnRecordingStatusUpdate,stopAndUnloadAsync,getURI:()=> "file:///temporary/retry-transcription-audio.m4a"};
  await expect(cleanupGabrooTranscriptionRecording({recording,fallbackUri:null,deleteTemporaryFile,resetAudioMode})).resolves.toEqual({
   statusCallbackDetached:true,recordingStopped:true,temporaryFileDeleted:true,audioModeRestored:false,retainedUri:null
  });
  await expect(cleanupGabrooTranscriptionRecording({recording,fallbackUri:null,deleteTemporaryFile,resetAudioMode})).resolves.toEqual({
   statusCallbackDetached:true,recordingStopped:true,temporaryFileDeleted:true,audioModeRestored:true,retainedUri:null
  });
  expect(setOnRecordingStatusUpdate).toHaveBeenCalledOnce();
  expect(stopAndUnloadAsync).toHaveBeenCalledOnce();
  expect(deleteTemporaryFile).toHaveBeenCalledOnce();
  expect(resetAudioMode).toHaveBeenCalledTimes(2);
 });
 it("uses the recording URI when available and still restores audio after file deletion fails",async()=>{
  const resetAudioMode=vi.fn(async()=>undefined);
  const deleteTemporaryFile=vi.fn(async()=>{throw new Error("delete failed");});
  await expect(cleanupGabrooTranscriptionRecording({
   recording:{
    setOnRecordingStatusUpdate:()=>undefined,
    stopAndUnloadAsync:async()=>undefined,
    getURI:()=> "file:///temporary/recording.m4a"
   },
   fallbackUri:"file:///temporary/fallback.m4a",
   deleteTemporaryFile,
   resetAudioMode
  })).resolves.toEqual({
   statusCallbackDetached:true,recordingStopped:true,temporaryFileDeleted:false,audioModeRestored:true,
   retainedUri:"file:///temporary/recording.m4a"
  });
  expect(deleteTemporaryFile).toHaveBeenCalledWith("file:///temporary/recording.m4a");
  expect(resetAudioMode).toHaveBeenCalledOnce();
 });
});


describe("Gabroo delayed recording URI cleanup",()=>{
 it("uses a URI that becomes available only after native stop completes",async()=>{
  const order:string[]=[];
  let stopped=false;
  const deleteTemporaryFile=vi.fn(async(uri:string)=>{order.push("delete:"+uri);});
  const resetAudioMode=vi.fn(async()=>{order.push("reset-audio");});
  await cleanupGabrooTranscriptionRecording({
   recording:{
    setOnRecordingStatusUpdate:()=>{order.push("detach-status");},
    stopAndUnloadAsync:async()=>{order.push("unload");stopped=true;},
    getURI:()=>{order.push("get-uri");return stopped?"file:///temporary/finalized-after-stop.m4a":null;}
   },
   fallbackUri:null,
   deleteTemporaryFile,
   resetAudioMode
  });
  expect(deleteTemporaryFile).toHaveBeenCalledWith("file:///temporary/finalized-after-stop.m4a");
  expect(order).toEqual(["detach-status","get-uri","unload","get-uri","delete:file:///temporary/finalized-after-stop.m4a","reset-audio"]);
  expect(resetAudioMode).toHaveBeenCalledOnce();
 });
});

describe("Gabroo orphaned transcription audio cleanup",()=>{
 it("restores the audio session even when deleting the detached temporary file fails",async()=>{
  const order:string[]=[];
  const resetAudioMode=vi.fn(async()=>{order.push("reset-audio");});
  const deleteTemporaryFile=vi.fn(async(uri:string)=>{order.push("delete:"+uri);throw new Error("file unavailable");});
  await expect(cleanupGabrooTranscriptionAudioFile({
   uri:"file:///temporary/orphaned-gabroo.m4a",
   deleteTemporaryFile,
   resetAudioMode
  })).resolves.toEqual({temporaryFileDeleted:false,audioModeRestored:true});
  expect(order).toEqual(["delete:file:///temporary/orphaned-gabroo.m4a","reset-audio"]);
  expect(resetAudioMode).toHaveBeenCalledOnce();
 });
});


describe("Gabroo local capture startup failure cleanup",()=>{
 it("still deletes the known temporary URI and restores audio when native stop rejects",async()=>{
  const order:string[]=[];
  const resetAudioMode=vi.fn(async()=>{order.push("reset-audio");});
  const deleteTemporaryFile=vi.fn(async(uri:string)=>{order.push("delete:"+uri);});
  await cleanupGabrooTranscriptionRecording({
   recording:{
    setOnRecordingStatusUpdate:()=>{order.push("detach-status");},
    stopAndUnloadAsync:async()=>{order.push("unload");throw new Error("native stop failed");},
    getURI:()=>{order.push("get-uri");return "file:///temporary/partial-capture.m4a";}
   },
   fallbackUri:null,
   deleteTemporaryFile,
   resetAudioMode
  });
  expect(deleteTemporaryFile).toHaveBeenCalledWith("file:///temporary/partial-capture.m4a");
  expect(order).toEqual(["detach-status","get-uri","unload","get-uri","delete:file:///temporary/partial-capture.m4a","reset-audio"]);
  expect(resetAudioMode).toHaveBeenCalledOnce();
 });
});


describe("Gabroo local microphone test cleanup result",()=>{
 it("confirms native stop, temporary-file deletion and audio restoration",async()=>{
  const order:string[]=[];
  const result=await cleanupGabrooLocalMicrophoneTestRecording({
   recording:{
    setOnRecordingStatusUpdate:()=>{order.push("detach-status");},
    stopAndUnloadAsync:async()=>{order.push("unload");},
    getURI:()=>{order.push("get-uri");return "file:///temporary/local-test.m4a";}
   },
   deleteTemporaryFile:async uri=>{order.push("delete:"+uri);},
   resetAudioMode:async()=>{order.push("reset-audio");}
  });
  expect(result).toEqual({statusCallbackDetached:true,recordingStopped:true,temporaryFileDeleted:true,audioModeRestored:true});
  expect(order).toEqual(["detach-status","get-uri","unload","get-uri","delete:file:///temporary/local-test.m4a","reset-audio"]);
 });
 it("retries file deletion without stopping an already-stopped native recording twice",async()=>{
  const stopAndUnloadAsync=vi.fn(async()=>undefined);
  const deleteTemporaryFile=vi.fn().mockRejectedValueOnce(new Error("file is locked")).mockResolvedValueOnce(undefined);
  const resetAudioMode=vi.fn(async()=>undefined);
  const recording={
   setOnRecordingStatusUpdate:vi.fn(),
   stopAndUnloadAsync,
   getURI:vi.fn(()=> "file:///temporary/retry-local-test.m4a")
  };
  await expect(cleanupGabrooLocalMicrophoneTestRecording({recording,deleteTemporaryFile,resetAudioMode})).resolves.toEqual({
   statusCallbackDetached:true,recordingStopped:true,temporaryFileDeleted:false,audioModeRestored:true
  });
  await expect(cleanupGabrooLocalMicrophoneTestRecording({recording,deleteTemporaryFile,resetAudioMode})).resolves.toEqual({
   statusCallbackDetached:true,recordingStopped:true,temporaryFileDeleted:true,audioModeRestored:true
  });
  expect(stopAndUnloadAsync).toHaveBeenCalledOnce();
  expect(recording.setOnRecordingStatusUpdate).toHaveBeenCalledOnce();
  expect(deleteTemporaryFile).toHaveBeenCalledTimes(2);
  expect(resetAudioMode).toHaveBeenCalledOnce();
 });
 it("retries callback detachment without repeating successful stop or file deletion",async()=>{
  const setOnRecordingStatusUpdate=vi.fn().mockImplementationOnce(()=>{throw new Error("detach failed");}).mockImplementation(()=>undefined);
  const stopAndUnloadAsync=vi.fn(async()=>undefined);
  const deleteTemporaryFile=vi.fn(async()=>undefined);
  const resetAudioMode=vi.fn(async()=>undefined);
  const recording={setOnRecordingStatusUpdate,stopAndUnloadAsync,getURI:()=> "file:///temporary/retry-callback.m4a"};
  await expect(cleanupGabrooLocalMicrophoneTestRecording({recording,deleteTemporaryFile,resetAudioMode})).resolves.toEqual({
   statusCallbackDetached:false,recordingStopped:true,temporaryFileDeleted:true,audioModeRestored:true
  });
  await expect(cleanupGabrooLocalMicrophoneTestRecording({recording,deleteTemporaryFile,resetAudioMode})).resolves.toEqual({
   statusCallbackDetached:true,recordingStopped:true,temporaryFileDeleted:true,audioModeRestored:true
  });
  expect(setOnRecordingStatusUpdate).toHaveBeenCalledTimes(2);
  expect(stopAndUnloadAsync).toHaveBeenCalledOnce();
  expect(deleteTemporaryFile).toHaveBeenCalledOnce();
  expect(resetAudioMode).toHaveBeenCalledOnce();
 });
 it("retries audio-session restoration without repeating successful recording cleanup",async()=>{
  const setOnRecordingStatusUpdate=vi.fn();
  const stopAndUnloadAsync=vi.fn(async()=>undefined);
  const deleteTemporaryFile=vi.fn(async()=>undefined);
  const resetAudioMode=vi.fn().mockRejectedValueOnce(new Error("audio reset failed")).mockResolvedValueOnce(undefined);
  const recording={setOnRecordingStatusUpdate,stopAndUnloadAsync,getURI:()=> "file:///temporary/retry-audio-reset.m4a"};
  await expect(cleanupGabrooLocalMicrophoneTestRecording({recording,deleteTemporaryFile,resetAudioMode})).resolves.toEqual({
   statusCallbackDetached:true,recordingStopped:true,temporaryFileDeleted:true,audioModeRestored:false
  });
  await expect(cleanupGabrooLocalMicrophoneTestRecording({recording,deleteTemporaryFile,resetAudioMode})).resolves.toEqual({
   statusCallbackDetached:true,recordingStopped:true,temporaryFileDeleted:true,audioModeRestored:true
  });
  expect(setOnRecordingStatusUpdate).toHaveBeenCalledOnce();
  expect(stopAndUnloadAsync).toHaveBeenCalledOnce();
  expect(deleteTemporaryFile).toHaveBeenCalledOnce();
  expect(resetAudioMode).toHaveBeenCalledTimes(2);
 });
 it("reports failed file deletion and audio restoration instead of claiming success",async()=>{
  const result=await cleanupGabrooLocalMicrophoneTestRecording({
   recording:{
    setOnRecordingStatusUpdate:()=>undefined,
    stopAndUnloadAsync:async()=>undefined,
    getURI:()=>"file:///temporary/local-test.m4a"
   },
   deleteTemporaryFile:async()=>{throw new Error("delete failed");},
   resetAudioMode:async()=>{throw new Error("audio reset failed");}
  });
  expect(result).toEqual({statusCallbackDetached:true,recordingStopped:true,temporaryFileDeleted:false,audioModeRestored:false});
 });
 it("does not claim deletion when the final URI lookup fails and no fallback URI exists",async()=>{
  let reads=0;
  const result=await cleanupGabrooLocalMicrophoneTestRecording({
   recording:{
    setOnRecordingStatusUpdate:()=>undefined,
    stopAndUnloadAsync:async()=>undefined,
    getURI:()=>{reads++;if(reads===1)return null;throw new Error("final URI unavailable");}
   },
   deleteTemporaryFile:async()=>undefined,
   resetAudioMode:async()=>undefined
  });
  expect(result).toEqual({statusCallbackDetached:true,recordingStopped:true,temporaryFileDeleted:false,audioModeRestored:true});
 });
 it("reports callback-detachment failure even when stop, deletion and audio reset succeed",async()=>{
  const result=await cleanupGabrooLocalMicrophoneTestRecording({
   recording:{
    setOnRecordingStatusUpdate:()=>{throw new Error("callback detach failed");},
    stopAndUnloadAsync:async()=>undefined,
    getURI:()=>"file:///temporary/local-test.m4a"
   },
   deleteTemporaryFile:async()=>undefined,
   resetAudioMode:async()=>undefined
  });
  expect(result).toEqual({statusCallbackDetached:false,recordingStopped:true,temporaryFileDeleted:true,audioModeRestored:true});
 });
 it("reports a native stop failure even if the file is deleted and audio mode is restored",async()=>{
  const result=await cleanupGabrooLocalMicrophoneTestRecording({
   recording:{
    setOnRecordingStatusUpdate:()=>undefined,
    stopAndUnloadAsync:async()=>{throw new Error("stop failed");},
    getURI:()=>"file:///temporary/local-test.m4a"
   },
   deleteTemporaryFile:async()=>undefined,
   resetAudioMode:async()=>undefined
  });
  expect(result).toEqual({statusCallbackDetached:true,recordingStopped:false,temporaryFileDeleted:true,audioModeRestored:true});
 });
});

describe("Gabroo audio mode restoration",()=>{
 it("reports failure and permits a later successful retry",async()=>{
  const resetAudioMode=vi.fn().mockRejectedValueOnce(new Error("audio session busy")).mockResolvedValueOnce(undefined);
  await expect(restoreGabrooAudioMode(resetAudioMode)).resolves.toBe(false);
  await expect(restoreGabrooAudioMode(resetAudioMode)).resolves.toBe(true);
  expect(resetAudioMode).toHaveBeenCalledTimes(2);
 });
});

describe("Gabroo audio-mode restoration result",()=>{
 it("confirms a successful audio-session reset",async()=>{
  const resetAudioMode=vi.fn(async()=>undefined);
  await expect(restoreGabrooAudioMode(resetAudioMode)).resolves.toBe(true);
  expect(resetAudioMode).toHaveBeenCalledOnce();
 });
 it("reports a failed audio-session reset so the caller can retain retry state",async()=>{
  const resetAudioMode=vi.fn(async()=>{throw new Error("audio session busy");});
  await expect(restoreGabrooAudioMode(resetAudioMode)).resolves.toBe(false);
  expect(resetAudioMode).toHaveBeenCalledOnce();
 });
});

describe("Gabroo transcription audio cleanup result",()=>{
 it("reports successful deletion and audio-session restoration",async()=>{
  const result=await cleanupGabrooTranscriptionAudioFile({
   uri:"file:///temporary/orphaned.m4a",
   deleteTemporaryFile:async()=>undefined,
   resetAudioMode:async()=>undefined
  });
  expect(result).toEqual({temporaryFileDeleted:true,audioModeRestored:true});
 });
 it("reports failed deletion so the caller can retain the URI for retry",async()=>{
  const resetAudioMode=vi.fn(async()=>undefined);
  const result=await cleanupGabrooTranscriptionAudioFile({
   uri:"file:///temporary/orphaned.m4a",
   deleteTemporaryFile:async()=>{throw new Error("file locked");},
   resetAudioMode
  });
  expect(result).toEqual({temporaryFileDeleted:false,audioModeRestored:true});
  expect(resetAudioMode).toHaveBeenCalledOnce();
 });
 it("reports audio restoration failure even when the temporary file was deleted",async()=>{
  const deleteTemporaryFile=vi.fn(async()=>undefined);
  const resetAudioMode=vi.fn(async()=>{throw new Error("audio session busy");});
  const result=await cleanupGabrooTranscriptionAudioFile({
   uri:"file:///temporary/audio-reset-retry.m4a",
   deleteTemporaryFile,
   resetAudioMode
  });
  expect(result).toEqual({temporaryFileDeleted:true,audioModeRestored:false});
  expect(deleteTemporaryFile).toHaveBeenCalledOnce();
  expect(resetAudioMode).toHaveBeenCalledOnce();
 });
});


describe("Gabroo transcription cleanup lock",()=>{
 it("rejects a second cleanup while the first asynchronous cleanup is pending",async()=>{
  const lock={current:false};
  let finish!:()=>void;
  const pending=new Promise<void>(resolve=>{finish=resolve;});
  const first=withGabrooTranscriptionCleanupLock(lock,async()=>{await pending;return "cleaned";});
  expect(lock.current).toBe(true);
  await expect(withGabrooTranscriptionCleanupLock(lock,async()=>"duplicate")).resolves.toEqual({acquired:false});
  finish();
  await expect(first).resolves.toEqual({acquired:true,result:"cleaned"});
  expect(lock.current).toBe(false);
 });

 it("keeps recording resources attached when cleanup lock is busy, then detaches them on retry",async()=>{
  const lock={current:true};
  const refs={
   recording:{current:{id:"recording-2"}},
   uri:{current:"file:///temporary/retry.m4a"},
   conversationId:{current:"conversation-2"}
  };
  const cleanup=vi.fn(async(resources)=>resources.uri);
  await expect(withGabrooTranscriptionResourcesCleanupLock(lock,refs,cleanup)).resolves.toEqual({acquired:false});
  expect(refs.recording.current).toEqual({id:"recording-2"});
  expect(refs.uri.current).toBe("file:///temporary/retry.m4a");
  expect(refs.conversationId.current).toBe("conversation-2");
  expect(cleanup).not.toHaveBeenCalled();
  lock.current=false;
  await expect(withGabrooTranscriptionResourcesCleanupLock(lock,refs,cleanup)).resolves.toEqual({acquired:true,result:"file:///temporary/retry.m4a"});
  expect(refs).toEqual({recording:{current:null},uri:{current:null},conversationId:{current:null}});
  expect(cleanup).toHaveBeenCalledOnce();
 });
 it("releases the lock after cleanup rejects so a deliberate retry can run",async()=>{
  const lock={current:false};
  await expect(withGabrooTranscriptionCleanupLock(lock,async()=>{throw new Error("cleanup failed");})).rejects.toThrow("cleanup failed");
  expect(lock.current).toBe(false);
  await expect(withGabrooTranscriptionCleanupLock(lock,async()=>"retry succeeded")).resolves.toEqual({acquired:true,result:"retry succeeded"});
 });

 it("restores detached resources when asynchronous cleanup throws, without overwriting newer resources",async()=>{
  const lock={current:false};
  const refs={
   recording:{current:{id:"recording-original"} as {id:string}|null},
   uri:{current:"file:///temporary/original.m4a" as string|null},
   conversationId:{current:"conversation-original" as string|null}
  };
  await expect(withGabrooTranscriptionResourcesCleanupLock(lock,refs,async()=>{
   refs.recording.current={id:"recording-newer"};
   refs.uri.current="file:///temporary/newer.m4a";
   refs.conversationId.current="conversation-newer";
   throw new Error("unexpected cleanup failure");
  })).rejects.toThrow("unexpected cleanup failure");
  expect(refs.recording.current).toEqual({id:"recording-newer"});
  expect(refs.uri.current).toBe("file:///temporary/newer.m4a");
  expect(refs.conversationId.current).toBe("conversation-newer");
  expect(lock.current).toBe(false);
 });

 it("restores detached resources when cleanup throws and no newer resource has taken ownership",async()=>{
  const lock={current:false};
  const refs={
   recording:{current:{id:"recording-original"} as {id:string}|null},
   uri:{current:"file:///temporary/original.m4a" as string|null},
   conversationId:{current:"conversation-original" as string|null}
  };
  await expect(withGabrooTranscriptionResourcesCleanupLock(lock,refs,async()=>{
   throw new Error("unexpected cleanup failure");
  })).rejects.toThrow("unexpected cleanup failure");
  expect(refs.recording.current).toEqual({id:"recording-original"});
  expect(refs.uri.current).toBe("file:///temporary/original.m4a");
  expect(refs.conversationId.current).toBe("conversation-original");
  expect(lock.current).toBe(false);
 });
});


describe("Gabroo abandoned startup cleanup retry",()=>{
 it("retries a failed late-recording file deletion without unloading the native recording twice",async()=>{
  const setOnRecordingStatusUpdate=vi.fn();
  const stopAndUnloadAsync=vi.fn(async()=>undefined);
  const deleteTemporaryFile=vi.fn().mockRejectedValueOnce(new Error("file locked")).mockResolvedValueOnce(undefined);
  const resetAudioMode=vi.fn(async()=>undefined);
  const recording={setOnRecordingStatusUpdate,stopAndUnloadAsync,getURI:()=> "file:///temporary/late-start-retry.m4a"};
  const conversationIdRef={current:"conversation-late"};
  await expect(cleanupAbandonedGabrooTranscriptionStart({
   recording,captureConversationId:"conversation-late",conversationIdRef,deleteTemporaryFile,resetAudioMode
  })).resolves.toEqual({
   statusCallbackDetached:true,recordingStopped:true,temporaryFileDeleted:false,audioModeRestored:true,
   retainedUri:"file:///temporary/late-start-retry.m4a"
  });
  expect(conversationIdRef.current).toBeNull();
  await expect(cleanupAbandonedGabrooTranscriptionStart({
   recording,captureConversationId:"conversation-late",conversationIdRef,deleteTemporaryFile,resetAudioMode
  })).resolves.toEqual({
   statusCallbackDetached:true,recordingStopped:true,temporaryFileDeleted:true,audioModeRestored:true,retainedUri:null
  });
  expect(setOnRecordingStatusUpdate).toHaveBeenCalledOnce();
  expect(stopAndUnloadAsync).toHaveBeenCalledOnce();
  expect(deleteTemporaryFile).toHaveBeenCalledTimes(2);
  expect(resetAudioMode).toHaveBeenCalledOnce();
 });

 it("retries audio-session restoration after abandoned startup cleanup without repeating recording or file cleanup",async()=>{
  const setOnRecordingStatusUpdate=vi.fn();
  const stopAndUnloadAsync=vi.fn(async()=>undefined);
  const deleteTemporaryFile=vi.fn(async()=>undefined);
  const resetAudioMode=vi.fn().mockRejectedValueOnce(new Error("audio session busy")).mockResolvedValueOnce(undefined);
  const recording={setOnRecordingStatusUpdate,stopAndUnloadAsync,getURI:()=> "file:///temporary/late-start-audio-retry.m4a"};
  const conversationIdRef={current:"conversation-late-audio"};
  await expect(cleanupAbandonedGabrooTranscriptionStart({
   recording,captureConversationId:"conversation-late-audio",conversationIdRef,deleteTemporaryFile,resetAudioMode
  })).resolves.toEqual({
   statusCallbackDetached:true,recordingStopped:true,temporaryFileDeleted:true,audioModeRestored:false,retainedUri:null
  });
  await expect(cleanupAbandonedGabrooTranscriptionStart({
   recording,captureConversationId:"conversation-late-audio",conversationIdRef,deleteTemporaryFile,resetAudioMode
  })).resolves.toEqual({
   statusCallbackDetached:true,recordingStopped:true,temporaryFileDeleted:true,audioModeRestored:true,retainedUri:null
  });
  expect(setOnRecordingStatusUpdate).toHaveBeenCalledOnce();
  expect(stopAndUnloadAsync).toHaveBeenCalledOnce();
  expect(deleteTemporaryFile).toHaveBeenCalledOnce();
  expect(resetAudioMode).toHaveBeenCalledTimes(2);
 });
});
