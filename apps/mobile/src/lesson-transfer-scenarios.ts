import type {GabenglishLearningDirection} from "./learner-settings";

export type LessonTransferScenario={id:"home"|"work_study"|"shopping"|"travel"|"restaurant";label:string;prompt:string};

/** Keep scenarios concrete and beginner-safe; Gabroo should wait for the learner's attempt. */
export function getLessonTransferScenarios(direction:GabenglishLearningDirection):LessonTransferScenario[]{
 if(direction==="ml_to_en")return [
  {id:"home",label:"വീട്ടിൽ",prompt:"വീട്ടിൽ ഒരു അതിഥിക്ക് ചായയോ വെള്ളമോ നൽകുന്ന സാഹചര്യം അഭിനയിക്കൂ. നീ വീട്ടുകാരനായി ഇംഗ്ലീഷിൽ സംസാരിക്കൂ; ഞാൻ അതിഥിയായി മറുപടി പറയാം. ആദ്യം അഭിവാദ്യം ചെയ്ത് ചായയോ വെള്ളമോ വേണോ എന്ന് ചോദിക്കൂ. ഒരു സമയം ഒരു ചോദ്യം മാത്രം ചോദിച്ച് എന്റെ മറുപടി കാത്തിരുന്ന് സംഭാഷണം സ്വാഭാവികമായി തുടരൂ; എന്റെ വാക്കുകൾ മുൻകൂട്ടി എഴുതിക്കൊടുക്കരുത്."},
  {id:"work_study",label:"ജോലി / പഠനം",prompt:"ഒരു സഹപ്രവർത്തകനോട് ഒരു ജോലിയുടെ സമയപരിധിയും സഹായവും ചോദിക്കുന്ന സാഹചര്യം അഭിനയിക്കൂ. നീ സഹപ്രവർത്തകനായി സംസാരിക്കൂ; ഞാൻ ഇംഗ്ലീഷിൽ മറുപടി പറയാം. ഒരു സമയം ഒരു ചോദ്യം മാത്രം ചോദിക്കൂ, എന്റെ മറുപടി കാത്തിരിക്കൂ, ആവശ്യമെങ്കിൽ ചെറിയ സൂചന നൽകൂ."},
  {id:"shopping",label:"ഷോപ്പിംഗ്",prompt:"ഒരു കടയിൽ ഒരു ഷർട്ടിന്റെ വിലയും ലഭ്യമായ വലുപ്പവും ചോദിച്ച് വാങ്ങുന്ന സാഹചര്യം അഭിനയിക്കൂ. നീ കടക്കാരനായി സംസാരിക്കൂ; ഞാൻ ഇംഗ്ലീഷിൽ മറുപടി പറയാം. ഒരു സമയം ഒരു ചോദ്യം മാത്രം ചോദിച്ച് എന്റെ മറുപടി കാത്തിരിക്കൂ; സംഭാഷണം എന്റെ തീരുമാനമനുസരിച്ച് മുന്നോട്ട് കൊണ്ടുപോകൂ."},
  {id:"travel",label:"യാത്ര",prompt:"റെയിൽവേ സ്റ്റേഷനിൽ ശരിയായ പ്ലാറ്റ്ഫോം കണ്ടെത്താൻ സഹായം ചോദിക്കുന്ന സാഹചര്യം അഭിനയിക്കൂ. നീ സ്റ്റേഷൻ ജീവനക്കാരനായി സംസാരിക്കൂ; ഞാൻ ഇംഗ്ലീഷിൽ ചോദിക്കുകയും മറുപടി നൽകുകയും ചെയ്യട്ടെ. ഒരു സമയം ഒരു ചോദ്യം മാത്രം ചോദിച്ച് എന്റെ ശ്രമം കേൾക്കൂ."},
  {id:"restaurant",label:"ഹോട്ടൽ / കഫേ",prompt:"ഒരു കഫേയിൽ ഭക്ഷണവും പാനീയവും ഓർഡർ ചെയ്യുന്ന സാഹചര്യം അഭിനയിക്കൂ. നീ ജീവനക്കാരനായി സംസാരിക്കൂ; ഞാൻ ഇംഗ്ലീഷിൽ ഓർഡർ ചെയ്യട്ടെ. ഒരു സമയം ഒരു ചോദ്യം മാത്രം ചോദിച്ച് എന്റെ മറുപടി കാത്തിരിക്കൂ; അവസാനം ഓർഡർ ശരിയായി മനസ്സിലായോ എന്ന് ഉറപ്പാക്കൂ."}
 ];
 return [
  {id:"home",label:"At home",prompt:"Role-play offering tea or water to a guest at home. Act as the guest and let me respond in Malayalam as the host. Greet me and ask one question at a time. Wait for my reply and let the conversation develop naturally; do not write my lines for me."},
  {id:"work_study",label:"Work / study",prompt:"Role-play asking a colleague about a work deadline and requesting help. Act as the colleague and let me answer in Malayalam. Ask one question at a time, wait for my reply, and offer a small hint only if needed."},
  {id:"shopping",label:"Shopping",prompt:"Practise buying a shirt in a shop and asking about its price and available sizes. Act as the shopkeeper and let me answer in Malayalam. Ask one question at a time, wait for my reply, and let my choices guide the conversation."},
  {id:"travel",label:"Travel",prompt:"Role-play asking a railway station employee for help finding the correct platform. Act as the employee and let me ask and answer in Malayalam. Ask one question at a time and listen to my attempt first."},
  {id:"restaurant",label:"Restaurant / café",prompt:"Role-play ordering food and a drink at a café. Act as the server and let me order in Malayalam. Ask one question at a time, wait for my reply, and confirm that you understood my order at the end."}
 ];
}
