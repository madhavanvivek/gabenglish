import type {GabrooSpeechSegment} from "@gabenglish/contracts";

export type GabrooSpeechVoiceAvailability={malayalam:boolean;english:boolean};

export type GabrooSpeechAvailabilityResult={
 playableSegments:GabrooSpeechSegment[];
 unavailableLanguages:Array<"ml"|"en">;
};

/** Keep supported language runs playable instead of dropping an entire mixed-language reply. */
export function resolveGabrooSpeechAvailability(
 segments:GabrooSpeechSegment[],
 availability:GabrooSpeechVoiceAvailability
):GabrooSpeechAvailabilityResult{
 const unavailableLanguages:Array<"ml"|"en">=[];
 if(!availability.malayalam&&segments.some(segment=>segment.language==="ml"))unavailableLanguages.push("ml");
 if(!availability.english&&segments.some(segment=>segment.language==="en"))unavailableLanguages.push("en");
 const playableSegments:GabrooSpeechSegment[]=[];
 let skippedSeparator="";
 for(const segment of segments){
  if(availability[segment.language==="ml"?"malayalam":"english"]){
   playableSegments.push({...segment,text:(playableSegments.length?skippedSeparator:"")+segment.text});
   skippedSeparator="";
  }else{
   skippedSeparator+=segment.text.match(/\\s+$/u)?.[0]??"";
  }
 }
 return {playableSegments,unavailableLanguages};
}
