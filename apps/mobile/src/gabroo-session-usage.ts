import { measureGabrooSpeechText, type GabrooSpeechTextMetrics } from "./gabroo-speech-usage.js";
import type { GabrooPlaybackUsage } from "./gabroo-playback-usage.js";
export type GabrooLearnerSpeechUsage = { recordingDurationMs:number; submittedTurnCount:number; reviewedText:GabrooSpeechTextMetrics };
export type GabrooConversationSpeechEstimate = { learnerRecordingMs:number; gabrooPlaybackMs:number; observedSpeechMs:number; learnerWordCount:number; gabrooWordCount:number; combinedWordCount:number; estimatedWordsPerHour:number|null; estimatedLearnerWordsPerHour:number|null; estimatedGabrooWordsPerHour:number|null; sampleDurationMs:number };
function safeCounter(value:number):number{return Number.isFinite(value)?Math.min(Number.MAX_SAFE_INTEGER,Math.max(0,Math.floor(value))):0;}
function safeAdd(left:number,right:number):number{return Math.min(Number.MAX_SAFE_INTEGER,safeCounter(left)+safeCounter(right));}
function safeTextMetrics(metrics:GabrooSpeechTextMetrics):GabrooSpeechTextMetrics{return{wordCount:safeCounter(metrics.wordCount),unicodeCodePointCount:safeCounter(metrics.unicodeCodePointCount),utf8ByteCount:safeCounter(metrics.utf8ByteCount)};}
export function emptyGabrooLearnerSpeechUsage():GabrooLearnerSpeechUsage{return{recordingDurationMs:0,submittedTurnCount:0,reviewedText:{wordCount:0,unicodeCodePointCount:0,utf8ByteCount:0}};}
/** Adds a learner turn only after the reviewed transcript was accepted by Gabroo. */
export function addGabrooLearnerSpeechTurn(current:GabrooLearnerSpeechUsage,recordingDurationMs:number,reviewedText:string):GabrooLearnerSpeechUsage{
 const safeDuration=safeCounter(recordingDurationMs),metrics=measureGabrooSpeechText(reviewedText),previousMetrics=safeTextMetrics(current.reviewedText);
 return{recordingDurationMs:safeAdd(current.recordingDurationMs,safeDuration),submittedTurnCount:safeAdd(current.submittedTurnCount,1),reviewedText:{wordCount:safeAdd(previousMetrics.wordCount,metrics.wordCount),unicodeCodePointCount:safeAdd(previousMetrics.unicodeCodePointCount,metrics.unicodeCodePointCount),utf8ByteCount:safeAdd(previousMetrics.utf8ByteCount,metrics.utf8ByteCount)}};
}
/** Interrupted/failed playback is excluded from rate denominators; projections require one minute of measured speech. */
export function estimateGabrooConversationSpeech(learner:GabrooLearnerSpeechUsage,playback:GabrooPlaybackUsage):GabrooConversationSpeechEstimate{
 const learnerRecordingMs=safeCounter(learner.recordingDurationMs),gabrooPlaybackMs=safeCounter(playback.completedPlaybackMs),learnerWordCount=safeCounter(learner.reviewedText.wordCount),gabrooWordCount=safeCounter(playback.completedText.wordCount),observedSpeechMs=safeAdd(learnerRecordingMs,gabrooPlaybackMs),combinedWordCount=safeAdd(learnerWordCount,gabrooWordCount);
 const estimatedWordsPerHour=observedSpeechMs>=60_000?Math.round(combinedWordCount*3_600_000/observedSpeechMs):null;
 const estimatedLearnerWordsPerHour=learnerRecordingMs>=60_000?Math.round(learnerWordCount*3_600_000/learnerRecordingMs):null;
 const estimatedGabrooWordsPerHour=gabrooPlaybackMs>=60_000?Math.round(gabrooWordCount*3_600_000/gabrooPlaybackMs):null;
 return{learnerRecordingMs,gabrooPlaybackMs,observedSpeechMs,learnerWordCount,gabrooWordCount,combinedWordCount,estimatedWordsPerHour,estimatedLearnerWordsPerHour,estimatedGabrooWordsPerHour,sampleDurationMs:observedSpeechMs};
}
