/** Stop native Gabroo speech without allowing platform errors to escape into UI handlers. */
export async function stopGabrooDeviceSpeech(stop:()=>Promise<void>):Promise<boolean>{
 try{await stop();return true;}catch{return false;}
}
