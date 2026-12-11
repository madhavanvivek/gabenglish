import type {GabenglishLearningDirection} from "./learner-settings";

export type LessonTransferScenario={id:"lesson_focus"|"home"|"work_study"|"shopping"|"travel"|"restaurant";label:string;prompt:string};

/** Keep scenarios concrete and beginner-safe; Gabroo should wait for the learner's attempt. */
function withGentleFeedbackGuidance(scenarios:LessonTransferScenario[],direction:GabenglishLearningDirection):LessonTransferScenario[]{
 const guidance=direction==="ml_to_en"
  ? "ഞാൻ ശ്രമിക്കുന്നതിന് മുമ്പ് പൂർണ്ണമായ ഉത്തരം പറഞ്ഞുകൊടുക്കരുത്. എന്റെ മറുപടിക്ക് ശേഷം ആദ്യം ഞാൻ ഉദ്ദേശിച്ചത് മനസ്സിലായെന്ന് ഉറപ്പാക്കൂ. അർത്ഥം വ്യക്തവും സ്വാഭാവികവുമാണെങ്കിൽ തിരുത്തൽ നിർബന്ധിക്കരുത്. തിരുത്തൽ ആവശ്യമെങ്കിൽ ഏറ്റവും പ്രധാനപ്പെട്ട ഒരു കാര്യം മാത്രം സൗമ്യമായി പറയൂ, സ്വാഭാവികമായ ഒരു മാതൃക കാണിച്ച് അതേ ആശയം വീണ്ടും പറയാൻ ക്ഷണിക്കൂ. ഒരേസമയം പല തെറ്റുകളും ചൂണ്ടിക്കാണിക്കരുത്; ശ്രമത്തെ മാന്യമായി പ്രോത്സാഹിപ്പിക്കൂ."
  : "Do not give me the full answer before I attempt it. After my reply, first acknowledge the meaning I intended. If my meaning is clear and natural, do not force a correction. If a correction is useful, explain only the single most important point gently, show a natural model, and invite me to express the same idea again. Do not list several mistakes at once; encourage the attempt respectfully.";
 return scenarios.map(scenario=>({...scenario,prompt:`${scenario.prompt} ${guidance}`}));
}

export function getLessonTransferScenarios(direction:GabenglishLearningDirection):LessonTransferScenario[]{
 if(direction==="ml_to_en")return withGentleFeedbackGuidance([
  {id:"lesson_focus",label:"പാഠവുമായി ബന്ധപ്പെട്ട്",prompt:"നമ്മൾ പഠിച്ച അംഗീകരിച്ച പാഠത്തിലെ ഒരു ആശയം, ആശയവിനിമയ ലക്ഷ്യം, അല്ലെങ്കിൽ ഉപയോഗപ്രദമായ ഇംഗ്ലീഷ് പ്രയോഗം എടുത്ത് പുതിയൊരു ദൈനംദിന സാഹചര്യത്തിൽ പരിശീലിക്കാം. പാഠത്തിലെ ഉള്ളടക്കത്തിൽ വ്യക്തമായ ഒരു ലക്ഷ്യം ലഭ്യമാണെങ്കിൽ അതുമായി ബന്ധമുള്ള പുതിയ സാഹചര്യം തിരഞ്ഞെടുക്കൂ; പാഠത്തിലെ ഉദാഹരണം അതേപടി ആവർത്തിക്കരുത്. ആദ്യം സാഹചര്യം മലയാളത്തിൽ ചുരുക്കി വിശദീകരിച്ച്, ഞാൻ ഇംഗ്ലീഷിൽ മറുപടി പറയാൻ ഒരു ചെറിയ ചോദ്യം ചോദിക്കൂ. ഒരു സമയം ഒരു ചോദ്യം മാത്രം ചോദിച്ച് എന്റെ മറുപടി കാത്തിരിക്കൂ. പാഠത്തിൽ നിന്ന് വ്യക്തമായ ലക്ഷ്യം കണ്ടെത്താനാകുന്നില്ലെങ്കിൽ അത് തുറന്നു പറയൂ; പാഠവുമായി ബന്ധമുണ്ടെന്ന് നടിക്കരുത്."},
  {id:"home",label:"വീട്ടിൽ",prompt:"വീട്ടിൽ ഒരു അതിഥിക്ക് ചായയോ വെള്ളമോ നൽകുന്ന സാഹചര്യം അഭിനയിക്കൂ. നീ അതിഥിയായി സംസാരിക്കൂ; ഞാൻ വീട്ടുകാരനായി ഇംഗ്ലീഷിൽ മറുപടി പറയാം. ആദ്യം അഭിവാദ്യം ചെയ്ത് ഒരു സമയം ഒരു ചോദ്യം മാത്രം ചോദിക്കൂ. ഞാൻ മറുപടി നൽകിയശേഷം സംഭാഷണം സ്വാഭാവികമായി തുടരൂ; എന്റെ വാക്കുകൾ മുൻകൂട്ടി എഴുതിക്കൊടുക്കരുത്."},
  {id:"work_study",label:"ജോലി / പഠനം",prompt:"ഒരു സഹപ്രവർത്തകനോട് ഒരു ജോലിയുടെ സമയപരിധിയും സഹായവും ചോദിക്കുന്ന സാഹചര്യം അഭിനയിക്കൂ. നീ സഹപ്രവർത്തകനായി സംസാരിക്കൂ; ഞാൻ ഇംഗ്ലീഷിൽ മറുപടി പറയാം. ഒരു സമയം ഒരു ചോദ്യം മാത്രം ചോദിക്കൂ, എന്റെ മറുപടി കാത്തിരിക്കൂ, ആവശ്യമെങ്കിൽ ചെറിയ സൂചന നൽകൂ."},
  {id:"shopping",label:"ഷോപ്പിംഗ്",prompt:"ഒരു കടയിൽ ഒരു ഷർട്ടിന്റെ വിലയും ലഭ്യമായ വലുപ്പവും ചോദിച്ച് വാങ്ങുന്ന സാഹചര്യം അഭിനയിക്കൂ. നീ കടക്കാരനായി സംസാരിക്കൂ; ഞാൻ ഇംഗ്ലീഷിൽ മറുപടി പറയാം. ഒരു സമയം ഒരു ചോദ്യം മാത്രം ചോദിച്ച് എന്റെ മറുപടി കാത്തിരിക്കൂ; സംഭാഷണം എന്റെ തീരുമാനമനുസരിച്ച് മുന്നോട്ട് കൊണ്ടുപോകൂ."},
  {id:"travel",label:"യാത്ര",prompt:"റെയിൽവേ സ്റ്റേഷനിൽ ശരിയായ പ്ലാറ്റ്ഫോം കണ്ടെത്താൻ സഹായം ചോദിക്കുന്ന സാഹചര്യം അഭിനയിക്കൂ. നീ സ്റ്റേഷൻ ജീവനക്കാരനായി സംസാരിക്കൂ; ഞാൻ ഇംഗ്ലീഷിൽ ചോദിക്കുകയും മറുപടി നൽകുകയും ചെയ്യട്ടെ. ഒരു സമയം ഒരു ചോദ്യം മാത്രം ചോദിച്ച് എന്റെ ശ്രമം കേൾക്കൂ."},
  {id:"restaurant",label:"ഹോട്ടൽ / കഫേ",prompt:"ഒരു കഫേയിൽ ഭക്ഷണവും പാനീയവും ഓർഡർ ചെയ്യുന്ന സാഹചര്യം അഭിനയിക്കൂ. നീ ജീവനക്കാരനായി സംസാരിക്കൂ; ഞാൻ ഇംഗ്ലീഷിൽ ഓർഡർ ചെയ്യട്ടെ. ഒരു സമയം ഒരു ചോദ്യം മാത്രം ചോദിച്ച് എന്റെ മറുപടി കാത്തിരിക്കൂ; അവസാനം ഓർഡർ ശരിയായി മനസ്സിലായോ എന്ന് ഉറപ്പാക്കൂ."}
 ],direction);
 return withGentleFeedbackGuidance([
  {id:"lesson_focus",label:"Lesson focus",prompt:"Let us practise one idea, communication goal, or useful Malayalam expression from the approved lesson we are studying in a fresh everyday situation. If the lesson content provides a clear focus, choose a new situation that uses it without repeating the lesson example. Briefly explain the scene in English, then ask me one short question so I can respond in Malayalam. Ask one question at a time and wait for my reply. If the approved lesson does not provide a clear focus, say so and do not pretend this role-play is lesson-aligned."},
  {id:"home",label:"At home",prompt:"Role-play offering tea or water to a guest at home. Act as the guest and let me respond in Malayalam as the host. Greet me and ask one question at a time. Wait for my reply and let the conversation develop naturally; do not write my lines for me."},
  {id:"work_study",label:"Work / study",prompt:"Role-play asking a colleague about a work deadline and requesting help. Act as the colleague and let me answer in Malayalam. Ask one question at a time, wait for my reply, and offer a small hint only if needed."},
  {id:"shopping",label:"Shopping",prompt:"Practise buying a shirt in a shop and asking about its price and available sizes. Act as the shopkeeper and let me answer in Malayalam. Ask one question at a time, wait for my reply, and let my choices guide the conversation."},
  {id:"travel",label:"Travel",prompt:"Role-play asking a railway station employee for help finding the correct platform. Act as the employee and let me ask and answer in Malayalam. Ask one question at a time and listen to my attempt first."},
  {id:"restaurant",label:"Restaurant / café",prompt:"Role-play ordering food and a drink at a café. Act as the server and let me order in Malayalam. Ask one question at a time, wait for my reply, and confirm that you understood my order at the end."}
 ],direction);
}
