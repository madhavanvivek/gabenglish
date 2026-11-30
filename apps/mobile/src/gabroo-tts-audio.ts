const BASE64_ALPHABET="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
/** Encode binary audio bytes without relying on Buffer or browser-only APIs. */
export function gabrooAudioBytesToBase64(bytes:Uint8Array):string{
 let output="";
 for(let i=0;i<bytes.length;i+=3){
  const first=bytes[i],hasSecond=i+1<bytes.length,hasThird=i+2<bytes.length;
  const second=hasSecond?bytes[i+1]:0,third=hasThird?bytes[i+2]:0;
  output+=BASE64_ALPHABET[first>>2]
   +BASE64_ALPHABET[((first&3)<<4)|(second>>4)]
   +(hasSecond?BASE64_ALPHABET[((second&15)<<2)|(third>>6)]:"=")
   +(hasThird?BASE64_ALPHABET[third&63]:"=");
 }
 return output;
}
