export type ListeningFeedbackCategory="grammar"|"vocabulary"|"spelling"|"meaning"|"word_order"|"other";
export type ListeningLearningDirection="ml_to_en"|"en_to_ml";

/** Labels the feedback focus in the learner's support language; this does not translate authored feedback. */
export function getListeningFeedbackCategoryCopy(category:ListeningFeedbackCategory,direction:ListeningLearningDirection){
 const english:Record<ListeningFeedbackCategory,string>={grammar:"Grammar",vocabulary:"Vocabulary",spelling:"Spelling",meaning:"Meaning",word_order:"Word order",other:"General practice"};
 const malayalam:Record<ListeningFeedbackCategory,string>={grammar:"വ്യാകരണം",vocabulary:"പദസമ്പത്ത്",spelling:"അക്ഷരവിന്യാസം",meaning:"അർത്ഥം",word_order:"പദക്രമം",other:"പൊതുപരിശീലനം"};
 return {heading:direction==="ml_to_en"?"പരിശീലന മേഖല":"Practice focus",label:(direction==="ml_to_en"?malayalam:english)[category]};
}
