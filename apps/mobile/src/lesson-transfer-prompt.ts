import type {GabenglishLearningDirection} from "./learner-settings";

/** A learner-editable prompt for transferring a completed lesson into a fresh speaking situation. */
export function getLessonTransferPrompt(direction:GabenglishLearningDirection):string{
 if(direction==="ml_to_en")return "ഈ പാഠത്തിൽ പഠിച്ച കാര്യങ്ങൾ ഒരു പുതിയ ദൈനംദിന സാഹചര്യത്തിൽ ഉപയോഗിച്ച് പരിശീലിക്കാം. ഒരു സമയം ഒരു ചോദ്യം മാത്രം ചോദിക്കൂ. ആദ്യം ഞാൻ ഇംഗ്ലീഷിൽ മറുപടി പറയട്ടെ; ശേഷം സൗമ്യമായി തിരുത്തി, മറ്റൊരു വാക്യത്തിൽ വീണ്ടും ഉപയോഗിക്കാൻ സഹായിക്കൂ. ഉത്തരം മുൻകൂട്ടി പറയരുത്.";
 return "Help me use what I learned in this lesson in a new everyday situation. Ask one question at a time, let me answer in Malayalam first, then give gentle feedback and invite me to try another sentence. Do not give me the answer before I try.";
}
