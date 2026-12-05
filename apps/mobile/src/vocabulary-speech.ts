export type VocabularySpeechLocales={sourceLanguage:string;targetLanguage:string};

/** Resolve speech locales from the learner's vocabulary direction. */
export function getVocabularySpeechLocales(direction:"ml_to_en"|"en_to_ml"):VocabularySpeechLocales{
 return direction==="ml_to_en"
  ?{sourceLanguage:"ml-IN",targetLanguage:"en-IN"}
  :{sourceLanguage:"en-IN",targetLanguage:"ml-IN"};
}
