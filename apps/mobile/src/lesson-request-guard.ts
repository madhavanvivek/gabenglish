/** Ignore asynchronous lesson work after navigation or a newer history load. */
export function isCurrentLessonRequest(requestId:number,currentRequestId:number):boolean{
 return requestId===currentRequestId;
}
