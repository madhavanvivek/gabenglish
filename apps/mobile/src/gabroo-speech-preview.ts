export type GabrooSpeechPreview={text:string;language:string;rate:number};

const MIN_PREVIEW_RATE=0.75;
const MAX_PREVIEW_RATE=1.5;

/** Build a short local preview using the learner's explanation language and saved speed. */
export function getGabrooSpeechPreview(supportLanguage:"ml"|"en"|undefined,rate:number):GabrooSpeechPreview{
 const safeRate=Number.isFinite(rate)?Math.min(MAX_PREVIEW_RATE,Math.max(MIN_PREVIEW_RATE,rate)):1;
 return {
  text:supportLanguage==="ml"?"നമുക്ക് ഇംഗ്ലീഷ് പരിശീലിക്കാം.":"Let’s practise English together.",
  language:supportLanguage==="ml"?"ml-IN":"en-IN",
  rate:safeRate
 };
}
