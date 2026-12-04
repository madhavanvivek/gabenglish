import { z } from "zod";
const schema=z.object({
 NODE_ENV:z.enum(["development","test","production"]).default("development"),
 HOST:z.string().default("0.0.0.0"),
 PORT:z.coerce.number().int().min(1).max(65535).default(4000),
 DATABASE_URL:z.string().url().optional(),
 AUTH_TOKEN_SECRET:z.string().min(32).default("gabenglish-local-development-secret-change-before-deploy"),
 CORS_ORIGINS:z.string().default("http://localhost:8081,http://localhost:19006"),
 GABROO_PROVIDER_URL:z.string().url().optional(),
 GABROO_PROVIDER_API_KEY:z.string().min(1).optional(),
 GABROO_PROVIDER_MODEL:z.string().trim().min(1).max(120).optional()
}).superRefine((value,ctx)=>{
 const providerFields=[value.GABROO_PROVIDER_URL,value.GABROO_PROVIDER_API_KEY,value.GABROO_PROVIDER_MODEL];
 if(providerFields.some(Boolean)&&!providerFields.every(Boolean)){
  ctx.addIssue({code:"custom",path:["GABROO_PROVIDER_URL"],message:"GABROO_PROVIDER_URL, GABROO_PROVIDER_API_KEY and GABROO_PROVIDER_MODEL must be configured together."});
 }
 if(value.GABROO_PROVIDER_URL){
  const providerUrl=new URL(value.GABROO_PROVIDER_URL);
  if(!["https:","http:"].includes(providerUrl.protocol)||providerUrl.username||providerUrl.password||providerUrl.hash){
   ctx.addIssue({code:"custom",path:["GABROO_PROVIDER_URL"],message:"The Gabroo provider URL must use HTTP(S) without embedded credentials or fragments."});
  }
 }
 if(value.NODE_ENV==="production"&&value.GABROO_PROVIDER_URL&&!value.GABROO_PROVIDER_URL.startsWith("https://")){
  ctx.addIssue({code:"custom",path:["GABROO_PROVIDER_URL"],message:"The Gabroo provider URL must use HTTPS in production."});
 }
 if(value.NODE_ENV==="production"&&value.AUTH_TOKEN_SECRET==="gabenglish-local-development-secret-change-before-deploy"){
  ctx.addIssue({code:"custom",path:["AUTH_TOKEN_SECRET"],message:"AUTH_TOKEN_SECRET must be replaced before production."});
 }
});
export function loadConfig(source:NodeJS.ProcessEnv=process.env){
 const p=schema.safeParse(source);
 if(!p.success)throw new Error("Invalid environment configuration");
 return {...p.data,corsOrigins:p.data.CORS_ORIGINS.split(",").map(x=>x.trim()).filter(Boolean)};
}
export type AppConfig=ReturnType<typeof loadConfig>;
