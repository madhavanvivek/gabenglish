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

/** Accept only feedback categories supported by Gabroo's revision-coaching route. */
export function getRevisionFocusRouteParam(value:unknown):RevisionPracticeCategory|undefined{
 return value==="grammar"||value==="vocabulary"||value==="spelling"||value==="meaning"||value==="word_order"||value==="other"?value:undefined;
}

/** Find the newest supported category even when a newer saved attempt has no category. */
export function getLatestRevisionFocusCategory(attempts:unknown):RevisionPracticeCategory|undefined{
 if(!Array.isArray(attempts))return undefined;
 const categorized=attempts.flatMap(item=>{
  if(typeof item!=="object"||item===null)return [];
  const record=item as Record<string,unknown>;
  const category=getRevisionFocusRouteParam(record.feedback_category);
  const timestamp=typeof record.attempted_at==="string"?Date.parse(record.attempted_at):Number.NaN;
  return category&&Number.isFinite(timestamp)?[{category,timestamp}]:[];
 });
 categorized.sort((a,b)=>b.timestamp-a.timestamp);
 return categorized[0]?.category;
}
