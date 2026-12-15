export type RevisionPracticeDirection="ml_to_en"|"en_to_ml";
export type RevisionPracticeCategory="grammar"|"vocabulary"|"spelling"|"meaning"|"word_order"|"other";

const guidance:Record<RevisionPracticeCategory,{ml:string;en:string}>={
 grammar:{ml:"വാക്യത്തിന്റെ വ്യാകരണക്രമം വീണ്ടും പരിശോധിച്ച് ഇംഗ്ലീഷിൽ ഒരിക്കൽ കൂടി ശ്രമിക്കൂ.",en:"Check the sentence structure once more, then try expressing it in Malayalam again."},
 vocabulary:{ml:"ഈ ആശയത്തിന് യോജിക്കുന്ന ഇംഗ്ലീഷ് വാക്ക് തിരഞ്ഞെടുക്കാൻ ശ്രദ്ധിച്ച് വീണ്ടും ശ്രമിക്കൂ.",en:"Choose a Malayalam word that fits the intended meaning, then try again."},
 spelling:{ml:"വാക്കുകളുടെ അക്ഷരക്രമം ശ്രദ്ധിച്ച് നിങ്ങളുടെ ഉത്തരം വീണ്ടും എഴുതൂ.",en:"Check the spelling carefully and write your Malayalam answer once more."},
 meaning:{ml:"നിങ്ങൾ ഉദ്ദേശിച്ച അർത്ഥം അതേപടി വ്യക്തമാകുന്നുണ്ടോ എന്ന് പരിശോധിച്ച് വീണ്ടും പറയൂ.",en:"Check whether your Malayalam response communicates the meaning you intended, then try again."},
 word_order:{ml:"വാക്കുകളുടെ ക്രമം സ്വാഭാവികമാണോ എന്ന് നോക്കി ഇംഗ്ലീഷിൽ വീണ്ടും പറയൂ.",en:"Reconsider the natural word order and try expressing the idea in Malayalam again."},
 other:{ml:"അർത്ഥം മനസ്സിൽ വെച്ച് നിങ്ങളുടെ സ്വന്തം വാക്കുകളിൽ വീണ്ടും ശ്രമിക്കൂ.",en:"Keep the intended meaning in mind and try again in your own Malayalam words."}
};

export function getRevisionRetryGuidance(direction:RevisionPracticeDirection,category?:RevisionPracticeCategory|null):string{
 const selected=category&&Object.prototype.hasOwnProperty.call(guidance,category)?guidance[category]!:guidance.other;
 return direction==="ml_to_en"?selected.ml:selected.en;
}

const revisionCategories=new Set<RevisionPracticeCategory>(["grammar","vocabulary","spelling","meaning","word_order","other"]);

/** Prefer the current result, then recover the newest saved category after a reload. */
export function getRevisionFocusCategory(
 currentCategory:unknown,
 attempts:ReadonlyArray<{feedback_category?:unknown}>=[]
):RevisionPracticeCategory|undefined{
 if(typeof currentCategory==="string"&&revisionCategories.has(currentCategory as RevisionPracticeCategory)){
  return currentCategory as RevisionPracticeCategory;
 }
 for(const attempt of attempts){
  const category=attempt?.feedback_category;
  if(typeof category==="string"&&revisionCategories.has(category as RevisionPracticeCategory)){
   return category as RevisionPracticeCategory;
  }
 }
 return undefined;
}
