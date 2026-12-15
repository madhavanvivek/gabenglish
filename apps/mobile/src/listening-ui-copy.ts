export type ListeningLearningDirection="ml_to_en"|"en_to_ml";

export function getListeningUiCopy(direction:ListeningLearningDirection){
 if(direction==="ml_to_en")return {
  naturalPace:"സ്വാഭാവിക വേഗം",slowPractice:"പതുക്കെയുള്ള പരിശീലനം",playAudio:"ഓഡിയോ കേൾക്കുക",pauseAudio:"ഓഡിയോ നിർത്തുക",replayAudio:"വീണ്ടും കേൾക്കുക",loadingAudio:"ഓഡിയോ ലോഡ് ചെയ്യുന്നു…",startingAudio:"ഓഡിയോ തുടങ്ങുന്നു…",changingSpeed:"വേഗം മാറ്റുന്നു…",pausingAudio:"ഓഡിയോ നിർത്തുന്നു…",
  interruptedStop:"ഓഡിയോ തടസ്സപ്പെട്ടതിനാൽ സുരക്ഷിതമായി നിർത്തി. വീണ്ടും കേൾക്കാൻ പ്ലേ അമർത്തുക.",speedError:"ഓഡിയോയുടെ വേഗം മാറ്റാൻ കഴിഞ്ഞില്ല.",inactive:"ആപ്പ് സജീവമല്ലാത്തതിനാൽ ഓഡിയോ താൽക്കാലികമായി നിർത്തിയിരിക്കുന്നു. പാഠത്തിലേക്ക് മടങ്ങി വീണ്ടും ശ്രമിക്കുക.",playbackError:"ഓഡിയോ പ്ലേ ചെയ്യാൻ കഴിഞ്ഞില്ല. ഇന്റർനെറ്റ് പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.",
  afterListening:"കേട്ടതിന് ശേഷം",thenAnswer:"ഇതിന് ഉത്തരം നൽകുക:",listenFirst:"ആദ്യം ഓഡിയോ കേൾക്കുക. അതുമായി ബന്ധപ്പെട്ട ചോദ്യത്തിന് ഉത്തരം നൽകിയ ശേഷമേ എഴുത്തുരൂപം കാണാൻ കഴിയൂ.",loadingTranscript:"എഴുത്തുരൂപം ലോഡ് ചെയ്യുന്നു…",transcriptAvailable:"എഴുത്തുരൂപം ലഭ്യമാണ്",showTranscript:"എഴുത്തുരൂപം കാണുക",transcriptHeading:"കേട്ടതിന്റെ എഴുത്തുരൂപം",transcriptUnavailable:"എഴുത്തുരൂപം ഇപ്പോൾ ലഭ്യമല്ല. വീണ്ടും ശ്രമിക്കുക.",submitQuestionUnlock:"എഴുത്തുരൂപം കാണാൻ താഴെയുള്ള ശ്രവണചോദ്യത്തിന് ഉത്തരം നൽകുക."
 };
 return {
  naturalPace:"Natural pace",slowPractice:"Slow practice",playAudio:"Play audio",pauseAudio:"Pause audio",replayAudio:"Replay audio",loadingAudio:"Loading audio…",startingAudio:"Starting audio…",changingSpeed:"Changing speed…",pausingAudio:"Pausing audio…",
  interruptedStop:"Audio was interrupted and stopped safely. Press play to start it again.",speedError:"Playback speed could not be changed.",inactive:"Playback is paused while the app is inactive. Return to the lesson to continue.",playbackError:"Audio could not be played. Check your connection and try again.",
  afterListening:"AFTER LISTENING",thenAnswer:"Then answer:",listenFirst:"Listen first. The transcript stays hidden until you submit the linked comprehension question.",loadingTranscript:"Loading transcript…",transcriptAvailable:"Transcript available",showTranscript:"Show listening transcript",transcriptHeading:"LISTENING TRANSCRIPT",transcriptUnavailable:"Transcript is not available yet. Please try again.",submitQuestionUnlock:"Submit the listening question below to unlock transcript review."
 };
}
