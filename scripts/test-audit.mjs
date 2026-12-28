import {logisticsWindow,localMinute} from "../lib/business/logistics-window.ts";
import {freeCabinets,nova} from "../lib/business/nova.ts";
import {ledVariants} from "../lib/business/led.ts";
import assert from "node:assert/strict";
import {PGlite} from "@electric-sql/pglite";
import {randomUUID} from "node:crypto";
import {readFile,readdir} from "node:fs/promises";
import {projectFinance} from "../lib/business/finance.ts";
import {editPhoto} from "../sanity/photo-framing.ts";

const interval=logisticsWindow("event",[
  {project_id:"event",kind:"montaj",starts:"2027-01-02T10:00Z",ends:"2027-01-02T12:00Z"},
  {project_id:"event",kind:"demontaj",starts:"2027-01-02T20:00Z",ends:"2027-01-02T23:00Z"},
  {project_id:"other",kind:"montaj",starts:"2027-01-01T10:00Z",ends:"2027-01-01T12:00Z"}
],[{project_id:"event",starts:"2027-01-02T08:00Z",ends:"2027-01-02T10:00Z"}]);
assert.equal(localMinute(interval.start),"2027-01-02T10:00");
assert.equal(localMinute(interval.end),"2027-01-03T01:00");

const wall=ledVariants(nova,6000,3000,false)[0];
assert.deepEqual([wall.count,wall.area,wall.minimum],[36,18,6]);
const schedule={projects:[{id:"event",status:"confirmed"}],reservations:[0,1].map(hour=>({
  project_id:"event",inventory_id:"led",quantity:3,starts:"2027-01-02T1"+hour+":00Z",ends:"2027-01-02T1"+(hour+1)+":00Z"
}))};
assert.equal(freeCabinets("led",18,schedule,"2027-01-02T12:00",120),30);
schedule.reservations[1].starts="2027-01-02T10:30Z";
assert.equal(freeCabinets("led",18,schedule,"2027-01-02T12:00",120),24);
assert.equal(freeCabinets("led",18,schedule,"2027-03-28T03:30",120),null);

for(const [width,height] of [[900,1600],[1600,900],[1000,1000],[3000,500]]){
 const crop={top:.02,bottom:.087,left:.011,right:.0109},hotspot={_type:"sanity.imageHotspot",x:.504213,y:.621888,width:.33454,height:.20127};
 const original={width,height,crop,hotspot};
 assert.deepEqual(editPhoto(original,"alt",.50,.62),{...original,alt:"alt"});
 assert.deepEqual(editPhoto(original,"alt",.42,.62).hotspot,{...hotspot,x:.42});
 assert.deepEqual(editPhoto({crop},"x",.5,.5),{crop,alt:"x"});
}
const project={status:"completed",budget_revenue:900000,revenue:1000000};
const assignments=[{id:"1",fee:100000,status:"confirmed"},{id:"2",fee:20000,status:"cancelled"}];
const cash=[{kind:"payment",amount:30000,assignment_id:"1"},{kind:"expense",amount:10000,assignment_id:"1"}];
const costs=[{estimated:150000,actual:200000,paid:50000,category:"supplier"},{mirror:"1",estimated:100000,actual:100000,paid:30000}];
const result=projectFinance(project,costs,assignments,cash,200000);
assert.deepEqual(result,{budget:900000,confirmed:1000000,estimated:250000,actual:310000,projected:650000,realized:690000,outflow:90000,balance:110000,pending:0,missingSuppliers:[],mismatches:[]});
assert.equal(projectFinance(project,costs,assignments,cash.slice(1),0).realized,result.realized);
assert.equal(projectFinance(project,[{...costs[0],actual:null}],assignments,cash,0).realized,null);
assert.equal(projectFinance({...project,status:"planned"},costs,assignments,cash,0).confirmed,0);

assert.equal(projectFinance(project,costs,assignments,cash,0,["outside"]).realized,null);
assert.equal(projectFinance(project,[{...costs[1],actual:10}],assignments,cash,0).realized,null);
const revised=[{...assignments[0],fee_estimate:85000},{...assignments[1],cancellation_settled:true}];
const adjusted=projectFinance(project,costs,revised,cash,0);
assert.equal(adjusted.estimated,235000);
assert.equal(adjusted.actual,330000);
const db=new PGlite(),admin=randomUUID(),tech=randomUUID(),other=randomUUID();
const rpc=async(name,payload)=>(await db.query("select public.business_"+name+"($1) as value",[JSON.stringify(payload)])).rows[0].value;
const access=async user=>{
 await db.exec("reset role");
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);
 await db.exec("set role authenticated");
};
try{
 await db.exec(`create role anon; create role authenticated; create schema auth;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth to anon,authenticated;`);
 const base=new URL("../supabase/migrations/",import.meta.url);
 for(const file of (await readdir(base)).filter(n=>n.endsWith(".sql")).sort())await db.exec(await readFile(new URL(file,base),"utf8"));
 await db.query("insert into auth.users values ($1,'admin@example.test',now()),($2,'tech@example.test',now()),($3,'other@example.test',now())",[admin,tech,other]);
 await db.query("insert into public.business_admins(user_id) values ($1)",[admin]);
 const person=randomUUID();
 await db.query("insert into business_private.crew(id,name,access) values ($1,'Test','active')",[person]);
 await db.exec(`insert into business_private.logistics_documents(id,snapshot,pdf)
 select gen_random_uuid(),jsonb_build_object('title','Test','project','Stage 01','beneficiary','Client test'),'abc'::bytea from generate_series(1,63)`);
 await access(other);
 for(const name of ["archive","sync_review","accounts","settings"]) await assert.rejects(()=>rpc(name,{}),{code:"42501"});
 await access(admin);
 const settings=payload=>rpc("settings",payload);
 const first=await settings({});
 assert.equal(first.days,null);assert.equal(first.prefix,"");assert.equal(first.next,1);
 assert.equal((await settings({operation:"administrators"})).admins[0].self,true);
 await assert.rejects(()=>settings({operation:"toggle",id:admin,active:false}),{code:"42501"});
 await assert.rejects(()=>settings({operation:"comercial",days:366,revision:0}),{code:"23514"});
 assert.equal((await settings({operation:"comercial",days:14,revision:0})).days,14);
 await assert.rejects(()=>settings({operation:"numerotare",prefix:"A",revision:0}),{code:"40001"});
 const updated=await settings({operation:"numerotare",prefix:"of",revision:1});
 assert.equal(updated.prefix,"OF");assert.equal(updated.days,14);
 const archive=await rpc("archive",{page:4,project:"stage",beneficiary:"test",kind:"Test"});
 assert.equal(archive.total,63);assert.equal(archive.documents.length,3);
 assert.equal((await rpc("archive",{number:archive.documents[0].number,from:"2099-01-01"})).total,0);
 assert.equal((await rpc("archive",{q:archive.documents[0].id})).total,1);
 await rpc("accounts",{operation:"invite",email:"tech@example.test",person});
 await access(other);assert.equal((await rpc("accounts",{operation:"accept"})).linked,false);
 await access(tech);assert.equal((await rpc("accounts",{operation:"accept"})).linked,true);
 await assert.rejects(()=>rpc("accounts",{operation:"recover",person}),{code:"42501"});
 await access(admin);
 assert.equal((await rpc("accounts",{operation:"recover",person})).email,"tech@example.test");
 const setAccess=state=>db.query("select public.business_staff('person',$1)",[JSON.stringify({name:"Test",id:person,account:tech,specialties:[],access:state})]);
 await setAccess("suspended");
 await assert.rejects(()=>rpc("accounts",{operation:"recover",person}),{code:"42501"});
 await access(tech);
 assert.equal((await db.query("select public.business_staff('self','{}') as data")).rows[0].data.active,false);
 await access(admin);await setAccess("active");
 const now=Date.now();
 const item={sanity_id:"qa-item",inventory_number:601,title:"Synthetic",stock_quantity:3,stock_unit:"piece",archived:false,source_updated_at:new Date(now-3000).toISOString()};
 const data={source:"local/andymedia-pro-dev",observedAt:new Date(now).toISOString(),items:[item]};
 const review=await rpc("sync_review",data);
 assert.equal(review.diff[0].action,"new");
 const apply={...data,fingerprint:review.fingerprint,mode:"apply",verified:true};
 assert.equal((await rpc("sync_review",{...apply,items:[{...item,title:"Changed"}]})).issue,"changed");
 assert.equal((await rpc("sync_review",apply)).changed,1);
 assert.equal((await rpc("sync_review",data)).diff.length,0);
 assert.ok((await rpc("sync_review",{mode:"status"})).succeeded_at);
 assert.equal((await rpc("sync_review",apply)).issue,"changed");
 assert.equal((await rpc("sync_review",{...data,items:[]})).issue,"empty");
 assert.equal((await rpc("sync_review",{...data,items:[item,item]})).issue,"identity");
 const id=randomUUID(),assignment=randomUUID();
 await db.exec("reset role");
 await db.query("insert into business_private.projects(id,title,starts,ends) values($1,'QA',now(),now()+interval '1 hour')",[id]);
 await db.query("insert into business_private.crew_assignments(id,project_id,person_id,duty,starts,ends,status) values($1,$2,$3,'QA',now(),now()+interval '1 hour','confirmed')",[assignment,id,person]);
 await access(admin);
 const production=async(op,details)=>(await db.query("select public.business_production($1,$2) as data",[op,JSON.stringify({id,...details})])).rows[0].data;
 const cost={label:"QA",reference:"FA-01",estimated:20,actual:50,paid:10,category:"fuel"};
 const added=await production("cost",cost);
 await assert.rejects(()=>production("cost",{...cost,reference:" fa-01 "}),{code:"23505"});
 await production("fee",{assignment,actual:500});
 await production("budget",{estimated:1000});
 const expense=label=>db.query("select public.business_staff('cash',$1)",[JSON.stringify({id:assignment,label,kind:"expense",amount:50})]);
 await assert.rejects(()=>expense("FA-01"),{code:"23505"});
 await expense("FA-02");
 await assert.rejects(()=>expense("fa-02"),{code:"23505"});
 await production("cost",{...cost,cost:added.id,mirror:assignment});
 assert.equal((await production("list",{})).costs[0].mirror,assignment);
 console.log("OK · profit, deduplication, cash, sync changes, 63 archived files, invitation identity, RLS, photo precision");
}finally{await db.close()}
