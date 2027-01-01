import { z } from "zod";
const schema=z.object({
 NODE_ENV:z.enum(["development","test","production"]).default("development"),
 HOST:z.string().default("0.0.0.0"),
 PORT:z.coerce.number().int().min(1).max(65535).default(4000),
 DATABASE_URL:z.string().url().optional(),
 AUTH_TOKEN_SECRET:z.string().min(32).default("gabenglish-local-development-secret-change-before-deploy"),
 CORS_ORIGINS:z.string().default("http://localhost:8081,http://localhost:19006"),
 RESEND_API_KEY:z.string().min(1).optional(),
 AUTH_EMAIL_FROM:z.string().min(3).optional(),
 TWILIO_ACCOUNT_SID:z.string().min(1).optional(),
 TWILIO_AUTH_TOKEN:z.string().min(1).optional(),
 TWILIO_FROM_NUMBER:z.string().min(3).optional()
}).superRefine((value,ctx)=>{
 if(value.NODE_ENV==="production"&&value.AUTH_TOKEN_SECRET==="gabenglish-local-development-secret-change-before-deploy"){
  ctx.addIssue({code:"custom",path:["AUTH_TOKEN_SECRET"],message:"AUTH_TOKEN_SECRET must be replaced before production."});
 }
 if(Boolean(value.RESEND_API_KEY)!==Boolean(value.AUTH_EMAIL_FROM)){
  ctx.addIssue({code:"custom",path:["RESEND_API_KEY"],message:"RESEND_API_KEY and AUTH_EMAIL_FROM must be configured together."});
 }
 const twilio=[value.TWILIO_ACCOUNT_SID,value.TWILIO_AUTH_TOKEN,value.TWILIO_FROM_NUMBER];
 if(twilio.some(Boolean)&&!twilio.every(Boolean)){
  ctx.addIssue({code:"custom",path:["TWILIO_ACCOUNT_SID"],message:"TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM_NUMBER must be configured together."});
 }
});
export function loadConfig(source:NodeJS.ProcessEnv=process.env){
 const p=schema.safeParse(source);
 if(!p.success)throw new Error("Invalid environment configuration");
 return {...p.data,corsOrigins:p.data.CORS_ORIGINS.split(",").map(x=>x.trim()).filter(Boolean)};
}
export type AppConfig=ReturnType<typeof loadConfig>;
