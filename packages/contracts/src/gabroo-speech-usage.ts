/**
 * Text and session-volume estimates for Gabroo speech operations.
 * Estimates are planning aids; provider invoices may count Unicode code
 * points, bytes, normalized text or request-level minimums differently.
 */
export type GabrooSpeechTextUsage={
 words:number;
 characters:number;
 nonWhitespaceCharacters:number;
};

export function measureGabrooSpeechText(text:string):GabrooSpeechTextUsage{
 const words=text.trim().length===0?0:text.trim().split(/\s+/u).length;
 const characters=Array.from(text).length;
 const nonWhitespaceCharacters=Array.from(text).filter(character=>! /\s/u.test(character)).length;
 return {words,characters,nonWhitespaceCharacters};
}

export type GabrooConversationUsageInput={
 sessionMinutes:number;
 learnerTalkSharePercent:number;
 learnerWordsPerMinute:number;
 gabrooWordsPerMinute:number;
 gabrooCharactersPerWord:number;
 pricePerMillionTtsCharacters?:number;
};

export type GabrooConversationUsageEstimate={
 learnerTalkMinutes:number;
 gabrooTalkMinutes:number;
 estimatedLearnerWords:number;
 estimatedGabrooWords:number;
 estimatedGabrooTtsCharacters:number;
 estimatedTtsCost?:number;
};

export function estimateGabrooConversationUsage(
 input:GabrooConversationUsageInput
):GabrooConversationUsageEstimate{
 const values=[
  input.sessionMinutes,input.learnerTalkSharePercent,
  input.learnerWordsPerMinute,input.gabrooWordsPerMinute,
  input.gabrooCharactersPerWord
 ];
 if(values.some(value=>!Number.isFinite(value)||value<0)||
  input.sessionMinutes===0||
  input.learnerTalkSharePercent>100||
  input.gabrooCharactersPerWord===0||
  (input.pricePerMillionTtsCharacters!==undefined&&
   (!Number.isFinite(input.pricePerMillionTtsCharacters)||input.pricePerMillionTtsCharacters<0))){
  throw new Error("Invalid Gabroo conversation usage assumptions.");
 }
 const learnerTalkMinutes=input.sessionMinutes*input.learnerTalkSharePercent/100;
 const gabrooTalkMinutes=input.sessionMinutes-learnerTalkMinutes;
 const estimatedLearnerWords=Math.round(learnerTalkMinutes*input.learnerWordsPerMinute);
 const estimatedGabrooWords=Math.round(gabrooTalkMinutes*input.gabrooWordsPerMinute);
 const estimatedGabrooTtsCharacters=Math.round(estimatedGabrooWords*input.gabrooCharactersPerWord);
 return {
  learnerTalkMinutes,
  gabrooTalkMinutes,
  estimatedLearnerWords,
  estimatedGabrooWords,
  estimatedGabrooTtsCharacters,
  ...(input.pricePerMillionTtsCharacters===undefined?{}:{
   estimatedTtsCost:Math.round(estimatedGabrooTtsCharacters/1_000_000*input.pricePerMillionTtsCharacters*1_000_000)/1_000_000
  })
 };
}

/** Measure multiple provider-bound text chunks without losing chunk boundaries. */
export function measureGabrooSpeechTexts(texts:readonly string[]):GabrooSpeechTextUsage{
 const totals={words:0,characters:0,nonWhitespaceCharacters:0};
 for(const text of texts){
  const usage=measureGabrooSpeechText(text);
  totals.words+=usage.words;
  totals.characters+=usage.characters;
  totals.nonWhitespaceCharacters+=usage.nonWhitespaceCharacters;
 }
 return totals;
}
