import {existsSync,readFileSync} from "node:fs";
import {parseEnv} from "node:util";
import {spawnSync} from "node:child_process";
import assert from "node:assert/strict";
import {resolve} from "node:path";

function validate(env) {
  const keys=["STAGING_SUPABASE_REF","STAGING_SANITY_ID","STAGING_ORIGIN","STAGING_PUBLISHABLE_KEY","STAGING_AUTH_SECRET","STAGING_EDITOR_TOKEN"];
  const missing=keys.filter(k=>!env[k]);
  if(missing.length)throw Error("Lipsesc "+missing.join(", "));
  const origin=new URL(env.STAGING_ORIGIN);
  if(origin.origin!==env.STAGING_ORIGIN||origin.protocol!=="https:"||!origin.hostname.startsWith("staging-")||
     /(^|\.)andymedia\.ro$/.test(origin.hostname))throw Error("Origine HTTPS de test nevalidă");
  if(!/^[a-z0-9]{20}$/.test(env.STAGING_SUPABASE_REF)||!/^[a-z0-9]{5,20}$/.test(env.STAGING_SANITY_ID)||
    env.STAGING_SANITY_ID==="h1hfty3l"||!env.STAGING_PUBLISHABLE_KEY.startsWith("sb_publishable_")||
    !env.STAGING_AUTH_SECRET.startsWith("sb_secret_"))throw Error("Identificatori sau chei de staging incompatibile");
  const url="https://"+env.STAGING_SUPABASE_REF+".supabase.co";
  const clean={};
  for(const key of ["PATH","Path","SystemRoot","WINDIR","TEMP","TMP","USERPROFILE","HOME","APPDATA","LOCALAPPDATA","COMSPEC","PATHEXT","PROCESSOR_ARCHITECTURE","NUMBER_OF_PROCESSORS"])
    if(process.env[key])clean[key]=process.env[key];
  for(const name of [".env",".env.local",".env.production",".env.production.local"]){
    if(!existsSync(name))continue;
    const local=parseEnv(readFileSync(name,"utf8"));
    if(local.SUPABASE_URL?.startsWith(url)||local.NEXT_PUBLIC_SANITY_PROJECT_ID===env.STAGING_SANITY_ID||
       [env.STAGING_EDITOR_TOKEN,env.STAGING_AUTH_SECRET,env.STAGING_PUBLISHABLE_KEY].some(x=>Object.values(local).includes(x)))
       throw Error("Resursă comună cu mediul existent");
    for(const key of Object.keys(local))clean[key]="";
  }
  return {...clean,NODE_ENV:"production",NEXT_TELEMETRY_DISABLED:"1",ANDYMEDIA_STAGE:"isolated",
    SUPABASE_URL:url,ANDYMEDIA_AUTH_ORIGIN:url,ANDYMEDIA_PRO_ORIGIN:origin.origin,
    SUPABASE_PUBLISHABLE_KEY:env.STAGING_PUBLISHABLE_KEY,ANDYMEDIA_AUTH_ADMIN_KEY:env.STAGING_AUTH_SECRET,
    NEXT_PUBLIC_SANITY_PROJECT_ID:env.STAGING_SANITY_ID,NEXT_PUBLIC_SANITY_DATASET:"andymedia-pro-dev",
    EQUIPMENT_SYNC_DATASET:"andymedia-pro-dev",ANDYMEDIA_SANITY_EDITOR_TOKEN:env.STAGING_EDITOR_TOKEN,
    SANITY_API_READ_TOKEN:env.STAGING_READ_TOKEN??"",RESEND_API_KEY:"",LEADS_TO:"",INDEXNOW_KEY:"",SANITY_REVALIDATE_SECRET:""};
}
const action=process.argv[2]??"check";
if(action==="selftest"){
 const sample={STAGING_SUPABASE_REF:"a".repeat(20),STAGING_SANITY_ID:"fake123",STAGING_ORIGIN:"https://staging-test.example.invalid",
   STAGING_PUBLISHABLE_KEY:"sb_publishable_mock",STAGING_AUTH_SECRET:"sb_secret_mock",STAGING_EDITOR_TOKEN:"mock-token"};
 const result=validate(sample);
 assert.equal(result.RESEND_API_KEY,"");assert.equal(result.EQUIPMENT_SYNC_DATASET,"andymedia-pro-dev");
 for(const bad of [{STAGING_SANITY_ID:"h1hfty3l"},{STAGING_ORIGIN:"http://staging-test.invalid"},{STAGING_AUTH_SECRET:""},{STAGING_ORIGIN:"https://andymedia.ro"}])
   assert.throws(()=>validate({...sample,...bad}));
 console.log("OK · staging isolation checks");
}else{
 const file=".andymedia-local/staging.env";
 if(!existsSync(file))throw Error("Configurare absentă: "+file);
 const env=validate(parseEnv(readFileSync(file,"utf8")));
 if(action==="check") console.log("Configurație validată local. Conexiunile externe nu au fost testate.");
 else if(action==="serve"){
   const next=resolve("node_modules/next/dist/bin/next");
   for(const args of [["build"],["start","--hostname","127.0.0.1","--port","3175"]]){
     const child=spawnSync(process.execPath,[next,...args],{env,stdio:"inherit",windowsHide:true});
     if(child.status!==0)process.exit(child.status??1);
   }
 }else throw Error("Mod necunoscut");
}
