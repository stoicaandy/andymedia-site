// Local Supabase protocol adapter backed by PostgreSQL RLS. Binds only to loopback.
import * as fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { makeEditorialSeed } from '../lib/business/editorial-seed.ts';
import * as http from 'node:http';
import { randomUUID, createHmac } from 'node:crypto';
import { spawn } from 'node:child_process';
import * as path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
const persistent=process.argv.includes('--persistent');
const directory=persistent?path.resolve('.andymedia-local','test'):await fs.mkdtemp(path.join(tmpdir(), 'andymedia-pro-preview-'));
await fs.mkdir(directory,{recursive:true});
const db=new PGlite(persistent?path.join(directory,'postgres'):undefined);
const frontendPort=persistent?3165:3155;
const apiTest=process.argv.includes("--test-api") && !persistent;
const backendPort=apiTest?3157:persistent?3166:3156;
const url='http://127.0.0.1:'+backendPort;
const admin='10000000-0000-4000-8000-000000000001', outsider='10000000-0000-4000-8000-000000000002';
const technician='10000000-0000-4000-8000-000000000003';
const accounts=new Map([['admin@example.test',admin],['observer@example.test',outsider],['tech@example.test',technician]]);
const password='Only synthetic local test';
const key='sb_publishable_'+randomUUID();
const signatureKey=randomUUID(), sessions=new Map();
const tables=/^business_(inventory|services|rates|latest_rates|clients|company|quotes|quote_lines|quote_presets|audit)$/;
const ident=/^[a-z_]+$/;
const backend=http.createServer((req,res)=>{handle(req,res).catch(error=>{
 const code=error.code||'unknown';res.writeHead(code==='42501'?403:400,{'Content-Type':'application/json'});
 res.end(JSON.stringify({code,message:'Synthetic test API failure'}));console.log('QA mock',req.method,req.url.split('?')[0],code);
});});
async function body(req){const chunks=[];for await(const chunk of req)chunks.push(chunk);return JSON.parse(Buffer.concat(chunks).toString()||'{}');}
function reply(res,data,status=200,headers={}){res.writeHead(status,{'Content-Type':'application/json',...headers});res.end(data===undefined?undefined:JSON.stringify(data));}
function token(id,email){
 const now=Math.floor(Date.now()/1000);
 const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
 const raw=enc({alg:'HS256',typ:'JWT'})+'.'+enc({sub:id,role:'authenticated',aud:'authenticated',email,iat:now,exp:now+3600});
 const access_token=raw+'.'+createHmac('sha256',signatureKey).update(raw).digest('base64url');
 const user={id,email,aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()};
 const session={access_token,refresh_token:randomUUID(),token_type:'bearer',expires_in:3600,expires_at:now+3600,user};
 sessions.set(access_token,session);
 return session;
}
const rpcArgs={
 business_unit_state:['p_id','p_state','p_note'],business_approve_rates:['p_ids'],
 business_is_admin:[],
 business_units:['p_operation','p_data'],
 business_logistics:['p_operation','p_data'],
 business_technical_lots:['p_operation','p_data'],
 business_custody:['p_operation','p_data'],
 business_staff:['p_operation','p_data'],
 business_calendar_feed:['p_token'],
 business_asset_flags:['p_id','p_data'],
 business_unit_media:['p_unit','p_id','p_filename','p_mime'],
 business_logistics_pdf:['p_id','p_snapshot','p_pdf'],
 business_production:['p_operation','p_data'],
 business_event_save:['p_data'],business_unit_availability:['p_id','p_ready','p_note'],
 business_event_from_quote:['p_quote'],
 business_reserve_event_day:['p_project','p_item','p_quantity'],
 business_unit_resources:['p_unit','p_id','p_filename','p_mime','p_shared'],
 business_event_resource:['p_data'],business_container_replace:['p_id','p_units'],
 business_retire_model:['p_id','p_retired'],
 business_rate_list_settings:['p_equipment','p_services'],
 business_rate_list_documents:['p_id','p_year','p_config','p_pdf'],
 business_equipment_intake:['p_sanity_id','p_data'],
 business_equipment_apply_intake:['p_sanity_id'],
 business_save_rate:['p_inventory_id','p_service_id','p_previous_id','p_amount_bani','p_unit','p_conversion','p_minutes','p_conditions','p_activate'],
 business_bulk_rates:['p_ids','p_basis_points','p_rounding_bani'],
 business_sync_review:['p_data'],business_archive:['p_data'],business_accounts:['p_data'],business_settings:['p_data'],
 business_sync_inventory:['p_source','p_observed_at','p_items','p_allow_empty'],
 business_quote_save:['p_id','p_revision','p_data'],business_quote_prepare:['p_id','p_revision'],business_quote_finish:['p_id','p_pdf_base64'],
 business_quote_preview:['p_id'],business_quote_pdf:['p_id'],business_quote_list:['p_search','p_status','p_offset'],
 business_quote_status:['p_id','p_status'],business_quote_copy:['p_id','p_new_id','p_revision','p_old_rates'],business_quote_preset:['p_name','p_lines'],
};
async function handle(req,res){
 const u=new URL(req.url,url);
 const tokenValue=(req.headers.authorization||'').replace(/^Bearer /,'');
 const session=sessions.get(tokenValue);
 if(req.headers.apikey!==key)return reply(res,{message:'Invalid test key'},401);
 if(u.pathname==='/auth/v1/token'){
   const input=await body(req);
   if(u.searchParams.get('grant_type')==='refresh_token'){
     const stored=[...sessions.values()].find(s=>s.refresh_token===input.refresh_token);
     return stored?reply(res,token(stored.user.id,stored.user.email)):reply(res,{message:'Invalid refresh'},400);
   }
   const id=accounts.get(input.email);
   return id&&input.password===password?reply(res,token(id,input.email)):reply(res,{message:'Invalid login'},400);
 }
 if(u.pathname==='/auth/v1/user')return session?reply(res,session.user):reply(res,{message:'Missing session'},401);
 if(u.pathname==='/auth/v1/logout'){sessions.delete(tokenValue);return reply(res,undefined,204);}
 const rpc=u.pathname.match(/^\/rest\/v1\/rpc\/(business_[a-z_]+)$/)?.[1];
 const table=u.pathname.match(/^\/rest\/v1\/(business_[a-z_]+)$/)?.[1];
 const input=['POST','PATCH'].includes(req.method)?await body(req):{};
 if(!rpc&&!table)return reply(res,{message:'Not found'},404);
 return db.transaction(async(tx)=>{
   await tx.exec(session?'set local role authenticated':'set local role anon');
   await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[session?.user.id??'']);
   if(rpc&&Object.hasOwn(rpcArgs,rpc)){
     const args=rpcArgs[rpc].map(a=>['p_items','p_data','p_lines','p_config','p_snapshot'].includes(a) && input[a] != null ? JSON.stringify(input[a]) : input[a]);
     if(rpc==='business_quote_list')return reply(res,(await tx.query('select * from public.business_quote_list($1,$2,$3)',args)).rows);
     const result=await tx.query('select public.'+rpc+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as value',args);
     return reply(res,result.rows[0].value);
   }
   if(!tables.test(table??''))return reply(res,{message:'Not found'},404);
   const prefer=req.headers.prefer??'';
   const single=req.headers.accept?.includes('object+json');
   const values=[], clauses=[];
   for(const [col,filter] of u.searchParams){
     if(!ident.test(col)||['select','order','limit','offset','on_conflict'].includes(col))continue;
     const dot=filter.indexOf('.');
     const op={eq:'=',neq:'<>'}[filter.slice(0,dot)];
     if(!op)throw Error('Unsupported QA filter');
     values.push(filter.slice(dot+1));
     clauses.push(col+op+'$'+values.length);
   }
   const where=clauses.length?' where '+clauses.join(' and '):'';
   if(req.method==='GET'||req.method==='HEAD'){
     const order=(u.searchParams.get('order')??'').split(',').filter(Boolean).map(value=>{
       const [column,direction]=value.split('.');
       if(!ident.test(column)||!['asc','desc'].includes(direction))throw Error('Invalid QA sort');
       return column+' '+direction;
     });
     const count=prefer.includes('count=exact')?Number((await tx.query('select count(*) as n from public.'+table+where,values)).rows[0].n):null;
     const limit=Math.min(1000,Math.max(1,Number(u.searchParams.get('limit')??1000)));
     const offset=Math.max(0,Number(u.searchParams.get('offset')??0));
     const records=req.method==='HEAD'?[]:(await tx.query('select * from public.'+table+where+
       (order.length?' order by '+order.join(','):'')+' limit '+limit+' offset '+offset,values)).rows;
     if(single&&records.length!==1)return reply(res,{code:'PGRST116',message:'No rows',details:'The result contains 0 rows'},406);
     return reply(res,req.method==='HEAD'?undefined:single?records[0]:records,200,count===null?{}:{'content-range':'0-0/'+count});
   }
   const columns=Object.keys(input);
   if(columns.some(column=>!ident.test(column)))throw Error('Invalid QA write');
   const args=columns.map(column=>input[column]);
   const returning=prefer.includes('return=representation')?' returning id':'';
   if(req.method==='POST'){
     const placeholders=args.map((_,i)=>'$'+(i+1)).join(',');
     const conflict=prefer.includes('merge-duplicates')?' on conflict (singleton) do update set '+columns.filter(c=>c!=='singleton').map(c=>c+'=excluded.'+c).join(','):'';
     const insert=columns.length?' ('+columns.join(',')+') values ('+placeholders+')':' default values';
     const result=await tx.query('insert into public.'+table+insert+conflict+returning,args);
     return reply(res,returning?single?result.rows[0]:result.rows:undefined,201);
   }
   const updateWhere=where.replace(/\$(\d+)/g,(_,n)=>'$'+(args.length+Number(n)));
   const result=await tx.query('update public.'+table+' set '+columns.map((col,i)=>col+'=$'+(i+1)).join(',')+updateWhere+returning,[...args,...values]);
   return reply(res,returning?single?result.rows[0]:result.rows:undefined,200);
 });
}
(async()=>{
 const initialized=(await db.query("select to_regclass('public.local_preview_migrations') is not null as enabled")).rows[0].enabled;
 if (!initialized) await db.exec("create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth to anon,authenticated; create table public.local_preview_migrations(name text primary key);");

 await db.exec('alter table auth.users add column if not exists email text');
 const migrations = path.join('supabase', 'migrations');
 for (const file of (await fs.readdir(migrations)).filter(name => name.endsWith('.sql')).sort()) {
   await db.transaction(async tx=>{
     if ((await tx.query("select name from public.local_preview_migrations where name=$1",[file])).rows.length) return;
     await tx.exec(await fs.readFile(path.join(migrations, file), 'utf8'));
     await tx.query("insert into public.local_preview_migrations values ($1)",[file]);
   });
 }
 const fixture = path.join(directory, 'catalog.json');
 const snapshot = process.env.ANDYMEDIA_EDITORIAL_SNAPSHOT;
 if (!(await db.query("select 1 from public.business_admins where user_id=$1",[admin])).rows.length) await db.transaction(async db=>{
 const seed = await makeEditorialSeed();
 const published = snapshot ? JSON.parse(await fs.readFile(snapshot, 'utf8')) : [];
 if (!Array.isArray(published) || published.some(doc => typeof doc?._id !== 'string' ||
     typeof doc?._type !== 'string' || /^(drafts|versions)\./.test(doc._id)) ||
     new Set(published.map(doc => doc._id)).size !== published.length || (snapshot && !published.length)) {
   throw Error('Expected a non-empty published editorial snapshot');
 }
 const covered = new Set(published.map(doc => doc._type));
 const documents = [...published, ...seed.filter(doc => !covered.has(doc._type))];
 await fs.writeFile(fixture, JSON.stringify(documents));
 const categories = new Map(documents.filter(doc => doc._type === 'equipmentCategory').map(doc => [doc._id, doc.title]));
 const inventory = documents.filter(doc => doc._type === 'equipment').map(doc => ({
   sanity_id: doc._id, inventory_number: doc.inventoryNumber, title: doc.title,
   category: categories.get(doc.category._ref), stock_quantity: doc.stockQuantity, stock_unit: doc.stockUnit,
   source_updated_at: doc._updatedAt, archived: false,
 }));
 await db.query('insert into auth.users(id) values ($1),($2),($3)', [admin, outsider, technician]);
 for(const [email,id] of accounts) await db.query("update auth.users set email=$1 where id=$2",[email,id]);
 await db.query('insert into public.business_admins(user_id) values ($1)', [admin]);
 const member=(await db.query("insert into business_private.crew(account,name,access,specialties,logistics) values ($1,'Tehnician demonstrativ','active',array['LED','Logistică'],true) returning id",[technician])).rows[0].id;
 {
   const tx=db;
   await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [admin]);
   await tx.query("select public.business_sync_inventory($1,now(),$2,false)", ['local/andymedia-pro-dev', JSON.stringify(inventory)]);
   const run=async (name,operation,data)=>(await tx.query("select public."+name+"($1,$2) as result",
     [operation,JSON.stringify(data)])).rows[0].result;
   const led="10000000-0000-4000-8000-000000000101";
   const retro="10000000-0000-4000-8000-000000000102";
   const cases=(count,size,label)=>Array.from({length:count},(_,index)=>({quantity:size,type:"Flightcase",label:label+" "+(index+1)}));
   await run("business_logistics","register",{id:led,mode:"new",title:"Cabinet LED · demo",category:"LED",quantity:36,
     billing:"bucată",rate:8500,conversion:1,series:[],packing:cases(6,6,"Flightcase LED demo")});
   await run("business_technical_lots","save",{id:led,label:"Lot LED sintetic",maker:"Producător demonstrativ",factory:"DEMO-01",
     color:"#D4AF37",notes:"Specificații sintetice pentru proba locală.",specs:{width:500,height:1000,pixelsX:128,pixelsY:256,pitch:"3,9 mm",caseCapacity:6,kg:12,watts:100,maxWatts:240}});
   await run("business_logistics","register",{id:retro,mode:"new",title:"Retro Light LED · demo",category:"Lumini",quantity:4,
     billing:"bucată",rate:12000,conversion:1,series:[],packing:cases(2,2,"Flightcase Retro demo")});
   const nextDay=new Date(Date.now()+7*86400000).toISOString().slice(0,10)+"T16:00";
   await run("business_production","project",{title:"Eveniment demonstrativ",location:"Locație fictivă",starts:nextDay,minutes:360,revenue:0,logistics:""});
   const project=(await tx.query("select id from business_private.projects where title='Eveniment demonstrativ'")).rows[0].id;
   const vehicle=(await run("business_staff","vehicle",{title:"Dubă demonstrativă",plate:"DEMO-01",technical:"ready",details:{}})).id;
   await run("business_staff","trip",{project,vehicle,person:member});
   await run("business_staff","assign",{project,person:member,vehicle,duty:"Tehnician LED",status:"pending"});
 }
 await db.exec("insert into public.business_clients(kind,name) values ('PJ','Client privat fictiv'); insert into public.business_company(singleton,name,vat_registered,conditions,tax_id,registration_no,billing_address,email,phone) values (true,'Emitent sintetic de test',false,'Conditii fictive.','CUI-FICTIV','REG-FICTIV','Adresa fictiva','emitent@example.test','Telefon fictiv');");
 const historicalServices = [
   ['Transport cu Auto Mercedes Sprinter 316', 'Se adaugă prețul carburantului.'],
   ['Montaj echipament în limita unei auto 3,5 t', 'Doar cu acces facil. Scări de maximum 4 trepte.'],
   ['Montaj echipament în limita unei auto, fără acces facil', 'Montaj la etaj, maximum un etaj.'],
   ['Mixaj / operare / calibrare sunet', 'Maximum 24 canale.'],
   ['Operator grafică vizuală', 'Resolume Arena.'],
   ['Operator lumini', 'Fără timecode.'],
   ['DJ', 'Program artistic cu fonograme. Prețul poate varia.'],
 ];
 for (const service of historicalServices) {
   await db.query("insert into public.business_services(name,notes) values ($1,$2)",service);
 }
 });
 await new Promise((ok, fail) => backend.once('error', fail).listen(backendPort, '127.0.0.1', ok));
 if(apiTest){
   try {
     Object.assign(process.env,{SUPABASE_TEST_URL:url,SUPABASE_TEST_PUBLISHABLE_KEY:key,
       SUPABASE_TEST_ADMIN_EMAIL:"admin@example.test",SUPABASE_TEST_ADMIN_PASSWORD:password,
       SUPABASE_TEST_OUTSIDER_EMAIL:"observer@example.test",SUPABASE_TEST_OUTSIDER_PASSWORD:password});
     await import("./test-business-api.mjs");
   } finally {
     backend.close();
     await db.close();
   }
   return;
 }
 console.log('ANDYmedia PRO local — http://127.0.0.1:'+frontendPort+'/gestiune');
 console.log('Cont demonstrativ: admin@example.test / Only synthetic local test');
 console.log(persistent?'Test persistent în '+directory:'Demo temporar');
 const server = spawn(process.execPath, ['node_modules/next/dist/bin/next','dev','--hostname','127.0.0.1','--port',String(frontendPort)], {
   env: { ...process.env, NODE_ENV:'development', NEXT_PUBLIC_SANITY_PROJECT_ID:'', SANITY_API_READ_TOKEN:'',
     ANDYMEDIA_SNAPSHOT_IMAGES: snapshot || persistent ? '1' : '',
     ANDYMEDIA_PRIVATE_MEDIA_DIR: path.join(directory,'private-media'),
     ANDYMEDIA_SANITY_EDITOR_TOKEN:'', EQUIPMENT_SYNC_DATASET:'', ANDYMEDIA_LOCAL_EDITORIAL:'1', EQUIPMENT_CATALOG_FILE:fixture,
     ANDYMEDIA_LOCAL_HISTORICAL_RATES_FILE:persistent?(process.env.ANDYMEDIA_LOCAL_HISTORICAL_RATES_FILE??''):'',
     ANDYMEDIA_LOCAL_RATES_CATALOG_FILE:persistent?path.join(directory,"tarife-comerciale-2026.json"):'',
     ANDYMEDIA_LOCAL_PERSISTENT:persistent?'1':'',
     ANDYMEDIA_PRO_ORIGIN:'http://127.0.0.1:'+frontendPort,
     SUPABASE_URL:url, SUPABASE_PUBLISHABLE_KEY:key, RESEND_API_KEY:'', LEADS_TO:'', LEADS_FROM:'',
     SANITY_REVALIDATE_SECRET:'', INDEXNOW_KEY:'', NEXT_TELEMETRY_DISABLED:'1' }, stdio:'inherit', windowsHide:true,
 });
 server.on('exit', code => { backend.close(async()=>{ await db.close(); process.exitCode = code ?? 0; }); });
 process.once('SIGINT', () => { server.kill(); });
})().catch(err => { console.error(err.message); process.exit(1); });
