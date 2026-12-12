"use server";

import {createClient} from "@supabase/supabase-js";
import {redirect} from "next/navigation";
import {businessClient,requireBusinessAdmin} from "@/lib/business/server";
import {businessConfig} from "@/lib/business/supabase";

const account="/gestiune/cont";
const team="/gestiune/echipe?stare=";
const value=(form:FormData,key:string)=>String(form.get(key)??"");
const auth={autoRefreshToken:false,persistSession:false,detectSessionInUrl:false};

export async function administer(form:FormData){
  const db=await requireBusinessAdmin(true);
  const operation=value(form,"operation");
  const person=value(form,"person");
  if(!["invite","recover","cancel"].includes(operation))redirect(team+"invalid");
  const config=businessConfig();
  const secret=process.env.ANDYMEDIA_AUTH_ADMIN_KEY;
  if(operation!=="cancel"&&(!config||new URL(config.url).origin!==process.env.ANDYMEDIA_AUTH_ORIGIN||
    !config.url.startsWith("https://")||operation==="invite"&&!secret)) redirect(team+"configurare");
  const request=await db.rpc("business_accounts",{p_data:{operation,person,email:value(form,"email")}});
  if(request.error)redirect(team+"invalid");
  if(operation==="cancel")redirect(team+"salvat");
  const email=request.data?.email;
  if(!email||!config)redirect(team+"invalid");
  let sent=false;
  try{
    if(operation==="invite"){
      const admin=createClient(config.url,secret!,{auth});
      const result=await admin.auth.admin.inviteUserByEmail(email);
      sent=!result.error;
      if(result.error?.code==="email_exists"||result.error?.code==="user_already_exists"){
        sent=!(await createClient(config.url,config.key,{auth}).auth.signInWithOtp({email,options:{shouldCreateUser:false}})).error;
      }
    }else{
      sent=!(await createClient(config.url,config.key,{auth}).auth.resetPasswordForEmail(email)).error;
    }
  }catch{sent=false}
  redirect(team+(sent?"trimis":"livrare"));
}

export async function changeAccount(form:FormData){
  const db=await businessClient(true);
  const fail=account+"?stare=invalid";
  if(!db)redirect(fail);
  const op=value(form,"operation");
  const password=value(form,"password");
  if(op!=="profile"&&op!=="email"&&(password.length<12||password.length>128||password!==value(form,"repeat")))redirect(fail);
  if(op==="code"){
    const email=value(form,"email").trim();
    const token=value(form,"code").trim();
    const type=value(form,"type");
    if(!/^\d{6,10}$/.test(token)||!["invite","recovery","email"].includes(type))redirect(fail);
    const result=await db.auth.verifyOtp({email,token,type:type as "invite"|"recovery"|"email"});
    if(result.error||!result.data.user)redirect(fail);
    await db.rpc("business_accounts",{p_data:{operation:"accept"}});
  }
  const user=(await db.auth.getUser()).data.user;
  if(!user?.email)redirect(fail);
  const admin=(await db.rpc("business_is_admin")).data;
  if(!admin&&!(await db.rpc("business_staff",{p_operation:"self",p_data:{}})).data?.active){
    await db.auth.signOut({scope:"local"});redirect("/gestiune/autentificare?stare=acces");
  }
  if(op==="profile"){
    const name=value(form,"name").trim(),phone=value(form,"phone").trim();
    if(!name||name.length>120||phone.length>40)redirect(fail);
    if((await db.auth.updateUser({data:{full_name:name,phone}})).error)redirect(fail);
  }else if(op==="password"||op==="code"||op==="email"){
    if(op!=="code"){
      const config=businessConfig();
      if(!config)redirect(fail);
      const login=await createClient(config.url,config.key,{auth}).auth.signInWithPassword({email:user.email,password:value(form,"current")});
      if(login.error||login.data.user?.id!==user.id)redirect(fail);
    }
    if(op==="email"){
      const email=value(form,"email").trim().toLowerCase();
      if(email.length>254||!/^\S+@[^\s@]+\.\S+$/.test(email)||email===user.email.toLowerCase())redirect(fail);
      const result=await db.auth.updateUser({email});
      if(result.error)redirect(account+"?stare=livrare");
      redirect(account+"?stare=confirmare");
    }
    if((await db.auth.updateUser({password})).error)redirect(fail);
    await db.auth.signOut({scope:"others"});
  }else redirect(fail);
  redirect(account+"?stare=salvat");
}
