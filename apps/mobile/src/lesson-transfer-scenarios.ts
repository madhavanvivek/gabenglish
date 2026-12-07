import type {GabenglishLearningDirection} from "./learner-settings";

export type LessonTransferScenario={id:"home"|"work_study"|"shopping"|"travel"|"restaurant";label:string;prompt:string};

/** Keep scenarios concrete and beginner-safe; Gabroo should wait for the learner's attempt. */
export function getLessonTransferScenarios(direction:GabenglishLearningDirection):LessonTransferScenario[]{
 if(direction==="ml_to_en")return [
  {id:"home",label:"വീട്ടിൽ",prompt:"വീട്ടിലെ ഒരു സാധാരണ സാഹചര്യം അഭിനയിക്കൂ. നീ കുടുംബാംഗമായി സംസാരിക്കൂ; ഞാൻ ഇംഗ്ലീഷിൽ മറുപടി പറയാം. ഒരു സമയം ഒരു ചോദ്യം മാത്രം ചോദിച്ച് എന്റെ മറുപടിക്കായി കാത്തിരിക്കൂ. ഞാൻ ശ്രമിക്കുന്നതിന് മുമ്പ് മാതൃകാ ഉത്തരം, പൂർണ്ണ വാക്യം, അല്ലെങ്കിൽ വിവർത്തനം നൽകരുത്. എന്റെ ശ്രമത്തിന് ശേഷം സൗമ്യമായി തിരുത്തി വീണ്ടും ശ്രമിക്കാൻ പറയൂ."},
  {id:"work_study",label:"ജോലി / പഠനം",prompt:"ജോലിയിലോ പഠനത്തിലോ ഉണ്ടാകുന്ന ഒരു ലളിതമായ സാഹചര്യം അഭിനയിക്കൂ. നീ സഹപ്രവർത്തകനോ കൂട്ടുകാരനോ ആയി ഒരു സമയം ഒരു ചോദ്യം വീതം ചോദിക്കൂ. ഞാൻ ഇംഗ്ലീഷിൽ മറുപടി പറയട്ടെ. എന്റെ ശ്രമത്തിന് മുമ്പ് മാതൃകാ ഉത്തരം നൽകരുത്; ആവശ്യമെങ്കിൽ ചെറിയ സൂചന മാത്രം നൽകൂ."},
  {id:"shopping",label:"ഷോപ്പിംഗ്",prompt:"ഒരു കടയിലെ സംഭാഷണം പരിശീലിപ്പിക്കൂ. നീ കടക്കാരനായി ഒരു സമയം ഒരു ചോദ്യം വീതം ചോദിക്കൂ. ഞാൻ ഇംഗ്ലീഷിൽ മറുപടി പറയാം. എന്റെ മറുപടിക്ക് മുമ്പ് മാതൃകാ ഉത്തരം നൽകരുത്. എന്റെ മറുപടിക്ക് ശേഷം ലളിതമായ തിരുത്തൽ നൽകി വീണ്ടും പറയാൻ അവസരം തരൂ."},
  {id:"travel",label:"യാത്ര",prompt:"യാത്രയ്ക്കിടെ സഹായം ചോദിക്കുന്ന ഒരു ചെറിയ സാഹചര്യം അഭിനയിക്കൂ. നീ നാട്ടുകാരനോ യാത്രാ സഹായിയോ ആയി ഒരു സമയം ഒരു ചോദ്യം വീതം ചോദിക്കൂ. ഞാൻ ഇംഗ്ലീഷിൽ മറുപടി പറയട്ടെ; ആദ്യം എന്റെ ശ്രമത്തിനായി കാത്തിരിക്കൂ. അതിന് മുമ്പ് മാതൃകാ ഉത്തരം നൽകരുത്."},
  {id:"restaurant",label:"ഹോട്ടൽ / കഫേ",prompt:"ഒരു ഹോട്ടലിലോ കഫേയിലോ ഭക്ഷണം ഓർഡർ ചെയ്യുന്ന സാഹചര്യം അഭിനയിക്കൂ. നീ ജീവനക്കാരനായി ഒരു സമയം ഒരു ചോദ്യം വീതം ചോദിക്കൂ. ഞാൻ ഇംഗ്ലീഷിൽ മറുപടി പറയട്ടെ. എന്റെ ശ്രമത്തിന് മുമ്പ് മാതൃകാ ഉത്തരം നൽകരുത്; അതിന് ശേഷം സൗമ്യമായി സഹായിക്കൂ."}
 ];
 return [
  {id:"home",label:"At home",prompt:"Role-play a simple situation at home. Speak as a family member and ask one question at a time. Wait for my Malayalam attempt. Do not give a model answer, complete sentence or translation before I try; then give gentle feedback and invite me to try again."},
  {id:"work_study",label:"Work / study",prompt:"Role-play a simple work or study situation. Speak as a colleague or classmate and ask one question at a time. Wait for my Malayalam attempt before offering a gentle correction. Do not provide a model answer or complete sentence first."},
  {id:"shopping",label:"Shopping",prompt:"Practise a short shop conversation. Act as the shopkeeper and ask one question at a time. Wait for my Malayalam attempt. Do not provide a model answer or translation first; then offer a simple correction and another chance."},
  {id:"travel",label:"Travel",prompt:"Role-play asking for help while travelling. Act as a local person or travel assistant and ask one question at a time. Wait for my Malayalam attempt. Do not provide a model answer or translation first; listen before helping me improve it."},
  {id:"restaurant",label:"Restaurant / café",prompt:"Role-play ordering food at a restaurant or café. Act as the server and ask one question at a time. Wait for my Malayalam attempt. Do not provide a model answer or translation first; then offer gentle feedback and a chance to try again."}
 ];
}
