/** Ignore asynchronous lesson work after navigation or a newer history load. */
export function isCurrentLessonRequest(
 requestId:number,
 currentRequestId:number,
 lessonId:string,
 currentLessonId:string
):boolean{
 return requestId===currentRequestId&&lessonId===currentLessonId;
}
