export type GabrooSpeechPreview={text:string;language:string;rate:number};

/** Build a short local preview using the learner's explanation language and saved speed. */
export function getGabrooSpeechPreview(supportLanguage:"ml"|"en"|undefined,rate:number):GabrooSpeechPreview{
 return {
  text:supportLanguage==="ml"?"നമുക്ക് ഇംഗ്ലീഷ് പരിശീലിക്കാം.":"Let’s practise English together.",
  language:supportLanguage==="ml"?"ml-IN":"en-IN",
  rate
 };
}
