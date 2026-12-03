/** Ignore asynchronous lesson actions after navigation or a newer lesson session. */
export function isCurrentLessonRequest(
 requestId:number,
 currentRequestId:number,
 lessonId:string,
 currentLessonId:string
):boolean{
 return requestId===currentRequestId&&lessonId===currentLessonId;
}
