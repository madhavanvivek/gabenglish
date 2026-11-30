import type {IncomingMessage,ServerResponse} from "node:http";

export function createGabrooRecognitionRequestLifecycle(
 request:Pick<IncomingMessage,"once"|"removeListener">,
 response:Pick<ServerResponse,"once"|"removeListener"|"writableEnded">
){
 const controller=new AbortController();
 const onRequestAborted=()=>controller.abort();
 const onResponseClosed=()=>{if(!response.writableEnded)controller.abort();};
 request.once("aborted",onRequestAborted);
 response.once("close",onResponseClosed);
 return {
  signal:controller.signal,
  cleanup(){
   request.removeListener("aborted",onRequestAborted);
   response.removeListener("close",onResponseClosed);
  }
 };
}
