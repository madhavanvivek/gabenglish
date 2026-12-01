export type GabrooExpoAudioPlaybackStatus={
 isLoaded:boolean;
 playing:boolean;
 currentTime:number;
 duration:number;
 didJustFinish:boolean;
 playbackState?:string;
};

export type GabrooLegacyPlaybackStatus={
 isLoaded:boolean;
 isPlaying:boolean;
 positionMillis:number;
 durationMillis:number;
 didJustFinish:boolean;
 error?:string;
};

export type GabrooExpoAudioPlayerLike={
 isLoaded:boolean;
 addListener:(event:"playbackStatusUpdate",listener:(status:GabrooExpoAudioPlaybackStatus)=>void)=>{remove:()=>void};
 play:()=>void;
 pause:()=>void;
 remove:()=>void;
 setPlaybackRate:(rate:number,quality?:"low"|"medium"|"high")=>void;
};

/**
 * Transitional adapter that lets the existing Gabroo playback state machine
 * consume expo-audio SDK 53 player events while retaining its tested lifecycle.
 */
export function createGabrooExpoAudioPlayerAdapter(player:GabrooExpoAudioPlayerLike){
 let subscription:{remove:()=>void}|undefined;
 return {
  async waitUntilLoaded(timeoutMs=15000){
   if(player.isLoaded)return;
   await new Promise<void>((resolve,reject)=>{
    let settled=false;
    const finish=(error?:Error)=>{
     if(settled)return;
     settled=true;subscription?.remove();subscription=undefined;clearTimeout(timeout);
     if(error)reject(error);else resolve();
    };
    const timeout=setTimeout(()=>finish(new Error("Gabroo audio took too long to load.")),timeoutMs);
    subscription=player.addListener("playbackStatusUpdate",status=>{
     if(status.isLoaded)finish();
     else if(status.playbackState==="failed")finish(new Error("Gabroo audio could not be loaded."));
    });
    if(player.isLoaded)finish();
   });
  },
  setOnPlaybackStatusUpdate(listener:((status:GabrooLegacyPlaybackStatus)=>void)|null){
   subscription?.remove();
   subscription=undefined;
   if(listener){
    subscription=player.addListener("playbackStatusUpdate",status=>listener({
     isLoaded:status.isLoaded,
     isPlaying:status.playing,
     positionMillis:Number.isFinite(status.currentTime)?Math.max(0,status.currentTime*1000):0,
     durationMillis:Number.isFinite(status.duration)?Math.max(0,status.duration*1000):0,
     didJustFinish:status.didJustFinish
    }));
   }
  },
  async playAsync(){player.play();},
  async stopAsync(){player.pause();},
  async unloadAsync(){subscription?.remove();subscription=undefined;player.remove();},
  async setRateAsync(rate:number,shouldCorrectPitch:boolean){
   player.setPlaybackRate(rate,shouldCorrectPitch?"high":"low");
  }
 };
}
