import pg from "pg";
import {Buffer} from "node:buffer";
import {loadConfig} from "./config.js";
import {buildApp} from "./app.js";
import type {OtpDeliveryAdapter} from "./auth.js";

const config=loadConfig();
const pool=config.DATABASE_URL?new pg.Pool({connectionString:config.DATABASE_URL,max:10,connectionTimeoutMillis:3000}):null;

const developmentOtpDelivery:OtpDeliveryAdapter|undefined=config.NODE_ENV==="development"?{send:async()=>true}:undefined;
const configuredOtpChannels=Boolean(config.RESEND_API_KEY&&config.AUTH_EMAIL_FROM)||Boolean(config.TWILIO_ACCOUNT_SID&&config.TWILIO_AUTH_TOKEN&&config.TWILIO_FROM_NUMBER);
const productionOtpDelivery:OtpDeliveryAdapter|undefined=configuredOtpChannels?{
 async send({channel,destination,code,expiresInSeconds}){
  const message=`Your Gabenglish verification code is ${code}. It expires in ${Math.ceil(expiresInSeconds/60)} minutes.`;
  try{
   if(channel==="email"&&config.RESEND_API_KEY&&config.AUTH_EMAIL_FROM){
    const response=await fetch("https://api.resend.com/emails",{
     method:"POST",
     headers:{authorization:"Bearer "+config.RESEND_API_KEY,"content-type":"application/json"},
     body:JSON.stringify({from:config.AUTH_EMAIL_FROM,to:[destination],subject:"Your Gabenglish verification code",text:message}),
     signal:AbortSignal.timeout(10000)
    });
    return response.ok;
   }
   if(channel==="phone"&&config.TWILIO_ACCOUNT_SID&&config.TWILIO_AUTH_TOKEN&&config.TWILIO_FROM_NUMBER){
    const form=new URLSearchParams({To:destination,From:config.TWILIO_FROM_NUMBER,Body:message});
    const credentials=Buffer.from(config.TWILIO_ACCOUNT_SID+":"+config.TWILIO_AUTH_TOKEN).toString("base64");
    const response=await fetch("https://api.twilio.com/2010-04-01/Accounts/"+config.TWILIO_ACCOUNT_SID+"/Messages.json",{
     method:"POST",
     headers:{authorization:"Basic "+credentials,"content-type":"application/x-www-form-urlencoded"},
     body:form,
     signal:AbortSignal.timeout(10000)
    });
    return response.ok;
   }
   return false;
  }catch{return false;}
 }
}:undefined;
const otpDelivery=config.NODE_ENV==="development"?developmentOtpDelivery:productionOtpDelivery;

const app=await buildApp(config,async()=>{if(!pool)return false;await pool.query("SELECT 1");return true;},pool??undefined,otpDelivery);
const shutdown=async()=>{await app.close();await pool?.end();process.exit(0);};
process.once("SIGINT",()=>void shutdown());process.once("SIGTERM",()=>void shutdown());
try{await app.listen({host:config.HOST,port:config.PORT});}catch(e){app.log.error(e);await pool?.end();process.exit(1);}
