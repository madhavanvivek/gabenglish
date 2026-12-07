export type GabrooSpeechLanguage="ml"|"en";
export type GabrooAvailableVoice={identifier:string;language:string};

/** Prefer the learner's Indian locale, then another voice for the same language. */
export function selectGabrooSpeechVoice(
 voices:GabrooAvailableVoice[],
 language:GabrooSpeechLanguage
):GabrooAvailableVoice|null{
 const prefix=language.toLowerCase()+"-";
 const available=voices.filter(voice=>typeof voice.language==="string"&&voice.language.trim().length>0);
 const normalized=available.map(voice=>({voice,locale:voice.language.trim().replace(/_/gu,"-").toLowerCase()}));
 const indian=normalized.find(item=>item.locale===prefix+"in");
 if(indian)return indian.voice;
 const regional=normalized.find(item=>item.locale.startsWith(prefix));
 if(regional)return regional.voice;
 return normalized.find(item=>item.locale===language.toLowerCase())?.voice??null;
}

/** Return required languages without an installed matching voice, preserving speech order. */
export function getMissingGabrooSpeechLanguages(
 requiredLanguages:GabrooSpeechLanguage[],
 voices:GabrooAvailableVoice[]
):GabrooSpeechLanguage[]{
 return [...new Set(requiredLanguages)].filter(language=>selectGabrooSpeechVoice(voices,language)===null);
}
