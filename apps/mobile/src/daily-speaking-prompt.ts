import type {GabenglishLearningDirection} from "./learner-settings.js";

export type DailySpeakingPrompt={title:string;prompt:string;practiceHint:string};
export type DailySpeakingContext={dueVocabularyCount?:number;inProgressLessonCount?:number};

const promptsByDirection:Record<GabenglishLearningDirection,DailySpeakingPrompt[]> = {
 ml_to_en:[
  {title:"A small win",prompt:"ഇന്ന് നടന്ന ഒരു ചെറിയ നല്ല കാര്യം ഇംഗ്ലീഷിൽ പറയൂ.",practiceHint:"Try two or three sentences. Start with “Today, I…”"},
  {title:"Your morning",prompt:"നിങ്ങളുടെ ഇന്നത്തെ രാവിലെ എങ്ങനെയായിരുന്നു എന്ന് ഇംഗ്ലീഷിൽ പറയൂ.",practiceHint:"Use simple past tense and one detail about your routine."},
  {title:"A favourite place",prompt:"നിങ്ങൾക്ക് ഇഷ്ടമുള്ള ഒരു സ്ഥലത്തെ കുറിച്ച് ഇംഗ്ലീഷിൽ വിവരിക്കൂ.",practiceHint:"Say where it is, why you like it, and what you do there."},
  {title:"A food memory",prompt:"മറക്കാനാകാത്ത ഒരു ഭക്ഷണ അനുഭവം ഇംഗ്ലീഷിൽ പറയൂ.",practiceHint:"Describe the food, the people and how you felt."},
  {title:"A helpful person",prompt:"നിങ്ങളെ സഹായിച്ച ഒരാളെ കുറിച്ച് ഇംഗ്ലീഷിൽ പറയൂ.",practiceHint:"Explain what happened and why it mattered."},
  {title:"Weekend plans",prompt:"ഈ വാരാന്ത്യത്തിൽ ചെയ്യാൻ ആഗ്രഹിക്കുന്ന കാര്യങ്ങൾ ഇംഗ്ലീഷിൽ പറയൂ.",practiceHint:"Use “I’m planning to…” and give one reason."},
  {title:"Learned something",prompt:"അടുത്തിടെ നിങ്ങൾ പഠിച്ച ഒരു പുതിയ കാര്യം ഇംഗ്ലീഷിൽ വിശദീകരിക്കൂ.",practiceHint:"Explain what it is and how you learned it."}
 ],
 en_to_ml:[
  {title:"A small win",prompt:"Tell Gabroo about one small good thing that happened today. Reply in Malayalam.",practiceHint:"Try two or three Malayalam sentences. Use Malayalam script if you can."},
  {title:"Your morning",prompt:"Describe how your morning went today. Reply in Malayalam.",practiceHint:"Use a simple past-tense sentence and one detail about your routine."},
  {title:"A favourite place",prompt:"Describe a place you enjoy visiting and why. Reply in Malayalam.",practiceHint:"Say where it is, why you like it, and what you do there."},
  {title:"A food memory",prompt:"Share a memorable food experience. Reply in Malayalam.",practiceHint:"Describe the food, the people and how you felt."},
  {title:"A helpful person",prompt:"Talk about someone who helped you. Reply in Malayalam.",practiceHint:"Explain what happened and why it mattered."},
  {title:"Weekend plans",prompt:"Tell Gabroo what you would like to do this weekend. Reply in Malayalam.",practiceHint:"Say what you plan to do and give one reason."},
  {title:"Learned something",prompt:"Explain something new you learned recently. Reply in Malayalam.",practiceHint:"Explain what it is and how you learned it."}
 ]
};

/** Treat malformed progress values as absent instead of accidentally activating adaptive prompts. */
function hasPositiveCount(value:number|undefined):boolean {
 return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

/** Resolve the calendar date in the learner's saved timezone, falling back safely to device-local time. */
function getCalendarDayNumber(date:Date,timeZone?:string):number {
 if(!Number.isFinite(date.getTime()))return 0;
 if(timeZone){
  try{
   const parts=new Intl.DateTimeFormat("en-US",{timeZone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
   const values=Object.fromEntries(parts.map(part=>[part.type,part.value]));
   const year=Number(values.year),month=Number(values.month),day=Number(values.day);
   if(Number.isInteger(year)&&Number.isInteger(month)&&Number.isInteger(day)&&month>=1&&month<=12&&day>=1&&day<=31){
    return Math.floor(Date.UTC(year,month-1,day)/86_400_000);
   }
  }catch{
   // Invalid or unsupported saved timezone: preserve the previous device-local fallback.
  }
 }
 return Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86_400_000);
}

/** Stable learner-calendar rotation: the same learner sees one predictable prompt each day. */
export function getDailySpeakingPrompt(
 direction:GabenglishLearningDirection,
 date:Date = new Date(),
 context:DailySpeakingContext = {},
 timeZone?:string
):DailySpeakingPrompt {
 const dayNumber=getCalendarDayNumber(date,timeZone);
 const list=promptsByDirection[direction];
 const daily=list[((dayNumber%list.length)+list.length)%list.length];
 if(hasPositiveCount(context.dueVocabularyCount)){
  return direction==="ml_to_en"
   ?{title:"Use a word you're reviewing",prompt:"നിങ്ങൾ ആവർത്തിച്ച് പഠിക്കുന്ന ഒരു ഇംഗ്ലീഷ് വാക്ക് തിരഞ്ഞെടുത്ത്, അത് ഉപയോഗിച്ച് നിങ്ങളുടെ ജീവിതവുമായി ബന്ധപ്പെട്ട ഒരു വാക്യം പറയൂ.",practiceHint:"Try the word in your own sentence. If you cannot remember it, ask Gabroo for a clue."}
   :{title:"Practise a word you're reviewing",prompt:"Choose one Malayalam word you have been reviewing and use it in a sentence. Reply in Malayalam.",practiceHint:"Try your own sentence first. If the word is difficult to recall, ask Gabroo for a clue."};
 }
 if(hasPositiveCount(context.inProgressLessonCount)){
  return direction==="ml_to_en"
   ?{title:"Explain what you're learning",prompt:"നിങ്ങൾ ഇപ്പോൾ പഠിച്ചുകൊണ്ടിരിക്കുന്ന പാഠത്തിൽ നിന്നുള്ള ഒരു ആശയം ലളിതമായ ഇംഗ്ലീഷ് വാക്യങ്ങളിൽ വിശദീകരിക്കൂ.",practiceHint:"Explain it in your own words. Gabroo can help if you get stuck."}
   :{title:"Explain what you're learning",prompt:"Explain one idea from a lesson you are currently studying. Reply in Malayalam.",practiceHint:"Try your own words first. Gabroo can help you find a natural Malayalam expression."};
 }
 return daily;
}
