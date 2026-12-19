import type {GabenglishLearningDirection} from "./learner-settings";

/** A learner-editable prompt for transferring a completed lesson into a fresh speaking situation. */
export function getLessonTransferPrompt(direction:GabenglishLearningDirection):string{
 if(direction==="ml_to_en")return "ഈ പാഠത്തിൽ പഠിച്ച കാര്യങ്ങൾ ഒരു പുതിയ ദൈനംദിന സാഹചര്യത്തിൽ ഉപയോഗിച്ച് പരിശീലിക്കാം. ഒരു സമയം ഒരു ചോദ്യം മാത്രം ചോദിക്കൂ; ആദ്യം ഞാൻ ഇംഗ്ലീഷിൽ മറുപടി പറയട്ടെ. ഞാൻ പറഞ്ഞതിന്റെ അർത്ഥം ആദ്യം അംഗീകരിക്കൂ. മറുപടി വ്യക്തവും സ്വാഭാവികവുമാണെങ്കിൽ തിരുത്തൽ നിർബന്ധിക്കരുത്. തിരുത്തൽ ആവശ്യമെങ്കിൽ ഏറ്റവും പ്രധാനപ്പെട്ട ഒരു കാര്യം മാത്രം സൗമ്യമായി വിശദീകരിച്ച് സ്വാഭാവികമായ മാതൃക കാണിക്കൂ; അതേ ആശയം വീണ്ടും പറയാൻ ക്ഷണിക്കൂ. ഉത്തരം മുൻകൂട്ടി പറയരുത്.";
 return "Help me use what I learned in this lesson in a new everyday situation. Ask one question at a time and let me answer in Malayalam first. Acknowledge what I meant before giving feedback. If my meaning is clear and natural, do not force a correction. If a correction is useful, explain only the single most important point gently, show a natural model, and invite me to express the same idea again. Do not give me the answer before I try.";
}
