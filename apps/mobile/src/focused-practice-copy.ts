export type FocusedPracticeDirection="ml_to_en"|"en_to_ml";
export type FocusedPracticeCategory="grammar"|"vocabulary"|"spelling"|"meaning"|"word_order"|"other";

const copy={
 ml_to_en:{
  back:"‹ നിങ്ങളുടെ പുരോഗതി",eyebrow:"ഗാബെംഗ്ലീഷ് · അധിക പരിശീലനം",title:"കുറച്ചുകൂടി പരിശീലിക്കാം",
  subtitle:"ഒരു അഭ്യാസം നിങ്ങളുടെ വേഗത്തിൽ പൂർത്തിയാക്കൂ. ഈ ആവർത്തന ശ്രമങ്ങൾ പ്രത്യേകം സൂക്ഷിക്കും; നിങ്ങളുടെ ആദ്യ പാഠത്തിന്റെ പൂർത്തീകരണത്തെ ഇത് മാറ്റില്ല.",
  preparing:"പരിശീലനം തയ്യാറാക്കുന്നു…",incomplete:"ഈ പരിശീലന ലിങ്ക് പൂർണ്ണമല്ല.",unavailable:"പ്രസിദ്ധീകരിച്ച പാഠത്തിൽ ഈ അഭ്യാസം ഇപ്പോൾ ലഭ്യമല്ല.",
  openError:"ഈ പരിശീലനം തുറക്കാൻ കഴിഞ്ഞില്ല.",returnProgress:"പുരോഗതിയിലേക്ക് മടങ്ങുക →",exercisePrefix:"അധിക അഭ്യാസം",
  answerPrefix:"ഉത്തരം: ",placeholder:"നിങ്ങളുടെ ഉത്തരം എഴുതൂ…",checking:"പരിശോധിക്കുന്നു…",check:"ഉത്തരം പരിശോധിക്കുക",
  correct:"ശരി — നന്നായി ചെയ്തു!",retry:"വീണ്ടും ശ്രമിക്കാം",practiceFocus:"പരിശീലന മേഖല",
  historyEyebrow:"ആവർത്തന ചരിത്രം",historyTitle:"നിങ്ങളുടെ പരിശീലന ശ്രമങ്ങൾ",
  historyCount:(n:number)=>n+" ആവർത്തന ശ്രമങ്ങൾ സംരക്ഷിച്ചിട്ടുണ്ട്.",
  historyNote:"ആദ്യ പാഠത്തിലെ ശ്രമങ്ങളും പൂർത്തീകരണവും മാറ്റമില്ലാതെ തുടരും.",
  historyLoading:"ചരിത്രം വീണ്ടെടുക്കുന്നു…",historyRetry:"സംരക്ഷിച്ച ചരിത്രം വീണ്ടും നോക്കുക",
  historyEmpty:"ആദ്യ ഉത്തരം പരിശോധിച്ച ശേഷം നിങ്ങളുടെ ശ്രമങ്ങൾ ഇവിടെ കാണാം.",
  gabrooHint:"ഒരു സൂചന വേണോ? ഗാബ്രൂവിനൊപ്പം പരിശീലിക്കൂ →",
  continueLesson:"പാഠത്തിലേക്ക് മടങ്ങുക →",
  categories:{grammar:"വ്യാകരണം",vocabulary:"പദസമ്പത്ത്",spelling:"അക്ഷരവിന്യാസം",meaning:"അർത്ഥം",word_order:"വാക്കുകളുടെ ക്രമം",other:"പൊതുപരിശീലനം"}
 },
 en_to_ml:{
  back:"‹ Your progress",eyebrow:"GABENGLISH · FOCUSED PRACTICE",title:"A little extra practice",
  subtitle:"Work on one exercise at your own pace. These revision attempts are saved separately and do not change your original lesson completion.",
  preparing:"Preparing your practice session…",incomplete:"This practice link is incomplete.",unavailable:"This exercise is no longer available in the published lesson.",
  openError:"Could not open this focused practice session.",returnProgress:"Return to progress →",exercisePrefix:"Focused exercise",
  answerPrefix:"Answer: ",placeholder:"Write your answer…",checking:"Checking…",check:"Check answer",
  correct:"Correct — well done!",retry:"Let's try again",practiceFocus:"Practice focus",
  historyEyebrow:"REVISION HISTORY",historyTitle:"Your focused attempts",
  historyCount:(n:number)=>n+" saved revision "+(n===1?"attempt.":"attempts."),
  historyNote:"Original lesson attempts and completion are unchanged.",
  historyLoading:"Restoring history…",historyRetry:"Retry saved history",
  historyEmpty:"Your revision attempts will appear here after you check your first answer.",
  gabrooHint:"Need a hint? Practise with Gabroo →",
  continueLesson:"Return to lesson →",
  categories:{grammar:"Grammar",vocabulary:"Vocabulary",spelling:"Spelling",meaning:"Meaning",word_order:"Word order",other:"General practice"}
 }
} as const;

export function getFocusedPracticeCopy(direction:FocusedPracticeDirection){
 return copy[direction];
}

export function getFocusedPracticeCategoryLabel(direction:FocusedPracticeDirection,category:FocusedPracticeCategory):string{
 return copy[direction].categories[category];
}
