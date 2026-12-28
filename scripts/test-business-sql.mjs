import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const admin = "10000000-0000-4000-8000-000000000001";
const outsider = "10000000-0000-4000-8000-000000000002";
const label = "Echipament fictiv";
const fixture = [{
  sanity_id: "fixture-item-a", inventory_number: 9001, title: label, category: "Test", stock_quantity: 3,
  stock_unit: "piece", archived: false, source_updated_at: "2026-01-01T10:00:00Z",
}];

async function asRole(role, user) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user ?? ""]);
  if (role) await db.exec(`set role ${role}`);
}

async function expectDenied(query, args = []) {
  await assert.rejects(() => db.query(query, args), { code: "42501" });
}

async function synchronize(items, offset = 0, allowEmpty = false, source = "local/andymedia-pro-dev") {
  return db.query("select public.business_sync_inventory($1, $2, $3::jsonb, $4) as changed",
    [source, new Date(Date.now() + offset).toISOString(), JSON.stringify(items), allowEmpty]);
}

async function writeRate(target, previous, amount, activate, service = false) {
  return db.query("select public.business_save_rate($1,$2,$3,$4,'bucată',1,1440,'', $5) as id",
    [service ? null : target, service ? target : null, previous, amount, activate]);
}

try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
  `);
  for (const file of ["20261210000100_commercial_management.sql", "20261210000200_commercial_operations.sql", "20261210000400_equipment_acquisition.sql", "20261210000500_rate_list_documents.sql", "20261210000600_production_management.sql", "20261210000700_physical_units.sql", "20261210000800_logistics_documents_media.sql", "20261210000900_rental_terms.sql", "20261210001000_logistics_containers.sql", "20261210001100_technical_lots.sql", "20261210001200_staff_fleet_calendar.sql", "20261210001300_internal_assets.sql", "20261211001500_flexible_events_units.sql", "20261211001600_shared_unit_resources.sql", "20261211001700_project_resource_shortcuts.sql", "20261211001800_inventory_retirement_and_quote_copy.sql", "20261212002000_container_registry.sql", "20261212002100_event_transport.sql", "20261212002200_project_finance.sql", "20261212002400_archive.sql", "20261212002500_auth_invitations.sql","20261213002700_reserve_legacy_numbers.sql","20261213002800_commercial_visibility.sql","20261213002900_asset_custody.sql","20261213003000_rate_provenance.sql","20261228003100_pro_operations.sql"]) {
    await db.exec(await readFile(new URL(`../supabase/migrations/${file}`, import.meta.url), "utf8"));
  }
  await db.query("insert into auth.users values ($1), ($2)", [admin, outsider]);
  await db.query("insert into public.business_admins(user_id) values ($1)", [admin]);

  const corrected=(await db.query("select name from business_private.logistics_types")).rows.map(row=>row.name);
  for (const name of ["Husă","Geantă","Ladă de transport"]) assert.ok(corrected.includes(name));
  const protectedTables = ["business_inventory", "business_rates", "business_services", "business_clients",
    "business_company", "business_quotes", "business_quote_lines", "business_audit", "business_latest_rates"];
  await asRole("anon");
  for (const table of protectedTables) await expectDenied(`select * from public.${table}`);
  await expectDenied("select public.business_is_admin()");
  await expectDenied("select public.business_rate_list_documents(null,null,null,null)");
  await expectDenied("select public.business_production('list','{}')");
  await expectDenied("select public.business_bulk_rates('{}', 1300, 500)");

  await asRole("authenticated", outsider);
  assert.equal((await db.query("select public.business_is_admin() as allowed")).rows[0].allowed, false);
  for (const table of protectedTables) assert.deepEqual((await db.query(`select * from public.${table}`)).rows, []);
  await expectDenied("select public.business_approve_rates('{}')");
  await expectDenied("select public.business_unit_state($1,'ready','')",[randomUUID()]);
  await expectDenied("insert into public.business_clients(kind,name) values ('PJ','Client neautorizat')");
  await expectDenied("insert into public.business_company(singleton,name) values (true,'Emitent neautorizat')");
  await expectDenied("insert into public.business_services(name) values ('Serviciu neautorizat')");
  await expectDenied("insert into public.business_admins(user_id) values ($1)", [outsider]);
  await assert.rejects(() => synchronize(fixture), { code: "42501" });
  await assert.rejects(() => writeRate(admin, null, 40000, true), { code: "42501" });
  await expectDenied("select public.business_bulk_rates('{}', 1300, 500)");

  await asRole("authenticated", admin);
  assert.equal((await db.query("select public.business_is_admin() as allowed")).rows[0].allowed, true);
  assert.equal((await synchronize(fixture)).rows[0].changed, 1);
  assert.equal((await synchronize(fixture)).rows[0].changed, 0);
  const original = (await db.query("select id, title, inventory_number, stock_quantity from public.business_inventory")).rows[0];
  assert.equal(original.title, label);
  assert.equal(Number(original.stock_quantity), 3);
  await assert.rejects(() => synchronize([{ ...fixture[0], inventory_number: 9002 }], 1000), { code: "23514" });
  await assert.rejects(() => synchronize([{ ...fixture[0], sanity_id: "different-item" }], 1000), { code: "23505" });
  await assert.rejects(() => synchronize(fixture, 1000, false, "local/other-source"), { code: "23514" });
  await assert.rejects(() => synchronize([], 1000), { code: "22023" });
  const updated = [{ ...fixture[0], title: "Echipament redenumit", stock_quantity: 7, source_updated_at: "2026-01-01T11:00:00Z" }];
  assert.equal((await synchronize(updated, 1000)).rows[0].changed, 1);
  assert.equal((await synchronize(fixture, 500)).rows[0].changed, 0);
  assert.equal((await db.query("select id from public.business_inventory")).rows[0].id, original.id);

  const firstRate = (await writeRate(original.id, null, 40000, true)).rows[0].id;
  await assert.rejects(() => writeRate(original.id, null, 50000, true), { code: "40001" });
  await expectDenied("update public.business_rates set amount_bani = 1 where id = $1", [firstRate]);
  const service = (await db.query("insert into public.business_services(name) values ('Serviciu fictiv') returning id")).rows[0].id;
  const serviceRate = (await writeRate(service, null, 37500, true, true)).rows[0].id;
  assert.equal((await db.query("select public.business_bulk_rates($1,1300,500) as n", [[firstRate, serviceRate]])).rows[0].n, 2);
  const proposals = (await db.query("select id, amount_bani, replaces_id from public.business_rates where status='draft'")).rows;
  assert.equal(proposals.find(({ replaces_id }) => replaces_id === firstRate).amount_bani, 45000);
  assert.equal(proposals.find(({ replaces_id }) => replaces_id === serviceRate).amount_bani, 42500);
  assert.equal((await db.query("select public.business_bulk_rates($1,1300,500) as n", [[firstRate]])).rows[0].n, 1);
  assert.equal((await db.query("select count(*) as n from public.business_rates where status='draft'")).rows[0].n, 2);
  assert.equal((await db.query("select amount_bani from public.business_rates where id=$1", [firstRate])).rows[0].amount_bani, 40000);

  const approve=ids=>db.query("select public.business_approve_rates($1) as count",[ids]);
  const approvalIds=proposals.map(r=>r.id);
  await assert.rejects(approve([...approvalIds,randomUUID()]),{code:"40001"});
  assert.equal((await db.query("select status from public.business_rates where id=$1",[firstRate])).rows[0].status,"active");
  await db.exec("begin");
  assert.equal((await approve(approvalIds)).rows[0].count,2);
  assert.deepEqual((await db.query("select amount_bani from public.business_rates where status='active' order by amount_bani")).rows.map(r=>r.amount_bani),[42500,45000]);
  await db.exec("rollback");
  const client = (await db.query("insert into public.business_clients(kind,name) values ('PJ','Client fictiv inițial') returning id")).rows[0].id;
  await db.query("insert into public.business_company(singleton,name) values (true,'Emitent fictiv')");
  await expectDenied("insert into public.business_quotes(event_name) values ('Emitere prematură')");
  await asRole(null, admin);
  const quote = (await db.query("insert into public.business_quotes(client_id,event_name) values ($1,'Eveniment test') returning id", [client])).rows[0].id;
  await db.query(`insert into public.business_quote_lines(quote_id,position,source_rate_id,description,billing_unit,quantity,unit_amount_bani)
    values ($1,1,$2,$3,'bucată',1,40000)`, [quote, firstRate, label]);
  const issued = { client: { name: "Client fictiv inițial" }, company: { name: "Emitent fictiv" },
    lines: [{ title: label, amount_bani: 40000 }], totals: { gross_bani: 40000 } };
  await db.query("update public.business_quotes set status='issued', issued_number='TEST-001', issued_at=now(), issued_document=$2 where id=$1",
    [quote, JSON.stringify(issued)]);
  await assert.rejects(() => db.query("update public.business_quote_lines set unit_amount_bani=10 where quote_id=$1", [quote]), { code: "23514" });
  await assert.rejects(() => db.query("update public.business_quotes set event_name='Modificat' where id=$1", [quote]), { code: "23514" });
  await assert.rejects(() => db.query("delete from public.business_quotes where id=$1", [quote]), { code: "23514" });

  await asRole("authenticated", admin);
  const proposal = proposals.find(({ replaces_id }) => replaces_id === firstRate);
  await writeRate(original.id, proposal.id, 45000, true);
  await assert.rejects(() => db.query("select public.business_bulk_rates($1,1300,500)", [[firstRate]]), { code: "40001" });
  await db.query("update public.business_clients set name='Client editat' where id=$1", [client]);
  await db.query("update public.business_company set name='Emitent editat' where singleton");
  const snapshot = (await db.query("select issued_document from public.business_quotes where id=$1", [quote])).rows[0].issued_document;
  assert.deepEqual(snapshot, issued);
  assert.equal((await db.query("select status from public.business_rates where id=$1", [firstRate])).rows[0].status, "retired");
  assert.equal((await synchronize([], 2000, true)).rows[0].changed, 1);
  assert.equal((await db.query("select archived from public.business_inventory where id=$1", [original.id])).rows[0].archived, true);
  const republished = [{ ...updated[0], title: "Echipament modificat după emitere", source_updated_at: "2026-01-01T12:00:00Z" }];
  assert.equal((await synchronize(republished, 3000)).rows[0].changed, 1);
  assert.equal((await db.query("select archived from public.business_inventory where id=$1", [original.id])).rows[0].archived, false);
  assert.deepEqual((await db.query("select issued_document from public.business_quotes where id=$1", [quote])).rows[0].issued_document, issued);

  const intake = { purchase_date: "2026-01-03", purchase_bani: 1234,
    units: [{ number: "UNIT-TEST-1", serial: "SERIAL-TEST-1" }], rate_bani: 1500, activate: true };
  await expectDenied("select * from business_private.equipment_intake");
  await db.query("select public.business_equipment_intake('synthetic-intake',$1)", [JSON.stringify(intake)]);
  const applyIntake = () => db.query("select public.business_equipment_apply_intake('synthetic-intake') as ok");
  assert.equal((await applyIntake()).rows[0].ok, false);
  await synchronize([...republished, { ...republished[0], inventory_number: 9002, sanity_id: "synthetic-intake" }], 4000);
  assert.equal((await applyIntake()).rows[0].ok, true);
  assert.equal((await applyIntake()).rows[0].ok, true);
  assert.deepEqual((await db.query("select amount_bani,status from public.business_rates where inventory_id = (select id from public.business_inventory where sanity_id='synthetic-intake')")).rows,
    [{ amount_bani: 1500, status: "active" }]);
  await asRole(null);
  assert.equal((await db.query("select serial from business_private.equipment_units")).rows[0].serial, "SERIAL-TEST-1");

  await asRole("authenticated", admin);
  // Exercise legacy import first, then verify the upgrade closes direct writes.
  await asRole(null);
  await db.exec(await readFile(new URL("../supabase/migrations/20261212002300_sync_review.sql",import.meta.url),"utf8"));
  await asRole("authenticated",admin);
  await assert.rejects(()=>synchronize(fixture),{code:"42501"});
  const production = async (operation, payload = {}) => (await db.query(
    "select public.business_production($1,$2) as result", [operation, JSON.stringify(payload)],
  )).rows[0].result;
  const contract = { title: "Test", location: "Test", logistics: "", starts: "2026-12-10T12:00", minutes: 120, revenue: 10000 };
  await production("project", contract);
  await production("project", { ...contract, title: "Test simultan" });
  await production("supplier", { name: "Furnizor fictiv", contact: "", specialties: "" });
  const { projects, suppliers } = await production("list");
  const testItem = (await db.query("select id,stock_quantity from public.business_inventory where sanity_id='synthetic-intake'")).rows[0];
  const reservation = { item: testItem.id, starts: contract.starts, minutes: 60, quantity: Number(testItem.stock_quantity) };
  await production("reserve", { ...reservation, id: projects[0].id });
  await assert.rejects(() => production("reserve", { ...reservation, id: projects[1].id }), { code: "23514" });
  await production("reserve", { ...reservation, id: projects[1].id, supplier: suppliers[0].id });
  await production("reserve", { ...reservation, id: projects[1].id, starts: "2026-12-10T13:00" });
  await production("cost", { id: projects[0].id, supplier: suppliers[0].id, label: "Transport", estimated: 2000, actual: 1500 });
  await production("payment", { id: projects[0].id, label: "Avans", amount: 3000 });
  const activity = await production("list");
  assert.equal(activity.reservations.length, 3);
  assert.equal(activity.costs[0].actual, 1500);
  assert.equal(activity.payments[0].amount, 3000);
  await expectDenied("select * from business_private.project_costs");
  const archived = (await db.query("select public.business_rate_list_documents(null,2026,'{}',$1) as value",
    [Buffer.from("%PDF-1.4 test").toString("base64")])).rows[0].value;
  const stored = (await db.query("select public.business_rate_list_documents($1,null,null,null) as value", [archived.id])).rows[0].value;
  assert.equal(Buffer.from(stored.base64,"base64").toString(), "%PDF-1.4 test");
  const asset = async (operation, payload) => (await db.query(
    "select public.business_units($1,$2) as result", [operation,JSON.stringify(payload)],
  )).rows[0].result;
  const unitPayload = {model:testItem.id,number:"INV-TEST-02",serial:"SERIAL-TEST-02",additional:true,technical:"ready",location:"Depozit",notes:""};
  const added = await asset("save",unitPayload);
  const stock = async()=> Number((await db.query("select stock_quantity from public.business_inventory where id=$1",[testItem.id])).rows[0].stock_quantity);
  assert.equal(await stock(),Number(testItem.stock_quantity)+1);
  await asset("save",{...unitPayload,id:added.id,notes:"updated"});
  const assetRead=await asset("read",{number:"inv-test-02"});
  assert.equal(assetRead.unit.id,added.id);
  assert.equal(assetRead.events.length,2);
  for (const reason of ["loan","part","lost","maintenance","fault","ready"]) {
    await db.query("select public.business_unit_state($1,$2,'test')",[added.id,reason]);
    const record=(await asset("read",{id:added.id})).unit;
    assert.equal(record.hold_reason,["loan","part","lost"].includes(reason)?reason:null);
    assert.equal(await stock(),Number(testItem.stock_quantity)+Number(reason==="ready"));
    assert.equal(record.unit_number,"INV-TEST-02");
  }
  const allocation = {...contract,title:"Rezervare unități",starts:"2099-12-10T12:00"};
  await production("project",allocation);
  const future = (await production("list")).projects.find(item=>item.title===allocation.title);
  await production("reserve",{...reservation,id:future.id,starts:allocation.starts,quantity:1});
  const futureReservation = (await production("list")).reservations.find(item=>item.project_id===future.id);
  const movement = {id:added.id,project:future.id,reservation:futureReservation.id};
  await asset("assign",movement);
  await assert.rejects(()=>asset("assign",movement),{code:"23514"});
  await asset("loaded",movement);
  await asset("returned",movement);
  await assert.rejects(()=>asset("returned",movement),{code:"22023"});
  await asset("fault",{id:added.id,detail:"Test tehnic"});
  assert.equal(await stock(),Number(testItem.stock_quantity));
  assert.equal((await asset("project",{project:future.id})).assignments[0].status,"returned");
  await expectDenied("select * from business_private.equipment_units");

  const archiveId=randomUUID();
  const archiveLogistics=async bytes=>(await db.query(
    "select public.business_logistics_pdf($1,$2,$3) as doc",
    [archiveId,JSON.stringify({title:"QA"}),bytes])).rows[0].doc;
  const originalBytes=Buffer.from("%PDF-1.4 archive fixture").toString("base64");
  const originalDoc=await archiveLogistics(originalBytes);
  assert.ok(originalDoc.number);
  await archiveLogistics(Buffer.from("different").toString("base64"));
  assert.equal((await archiveLogistics(null)).pdf,originalBytes);
  const logistics=async(operation,payload={})=>(await db.query("select public.business_logistics($1,$2) as result",
    [operation,JSON.stringify(payload)])).rows[0].result;
  const empty={label:"Test",type:"Flightcase",capacity:2};
  const created=await logistics("container",empty);
  const archivedBox={...empty,...created,technical:"retired"};
  await logistics("container",archivedBox);
  const entry=(await logistics("list")).containers.find(row=>row.id===created.id);
  assert.equal(entry.capacity,2);
  await assert.rejects(()=>logistics("delete",created),{code:"23514"});
  await logistics("delete",{...created,confirm:entry.code});
  assert.equal(await logistics("lookup",created),null);
  const batchId=randomUUID();
  const order={id:batchId,mode:"new",title:"Retro Light LED",quantity:4,category:"Lumini",series:["RETRO-01","RETRO-02"],
    cost:100003,costMode:"total",rate:18000,billing:"bucată",conversion:1,
    packing:[{quantity:2,type:"Flightcase",label:"Retro 1"},{quantity:2,type:"Flightcase",label:"Retro 2"}]};
  await logistics("register",order);
  await logistics("register",order);
  const lots=await logistics("list");
  const registered=lots.acquisitionUnits.filter(unit=>unit.acquisition_id===batchId);
  const cases=lots.containers.filter(box=>box.acquisition_id===batchId);
  assert.equal(registered.length,4);
  assert.equal(cases.length,2);
  await assert.rejects(()=>logistics("container",{...empty,id:cases[0].id,capacity:1}),{code:"23514"});
  await logistics("container",{...empty,id:cases[1].id,label:cases[1].label});
  const excess=lots.members.find(member=>member.container_id===cases[0].id).unit_id;
  await assert.rejects(()=>logistics("move",{id:cases[1].id,unit:excess}),{code:"23514"});
  assert.equal((await logistics("list")).members.find(row=>row.unit_id===excess).container_id,cases[0].id);
  await logistics("container",{...empty,id:cases[1].id,label:cases[1].label,capacity:null});
  const photo=randomUUID();
  await logistics("photo",{id:cases[0].id,photo});
  assert.deepEqual((await logistics("lookup",{id:cases[0].id})).photos,[photo]);
  assert.equal(lots.members.filter(member=>member.container_id===cases[0].id).length,2);
  const {model}=await logistics("acquisition",{id:batchId});
  assert.ok(model.inventory_number>51);
  const flags={kind:"rental",register:true,qr:true,reservable:true,rentable:true,public:true,internal:true};
  for(const [quotes,rates] of [[false,true],[true,false],[true,true]]){
    await db.query("select public.business_asset_flags($1,$2)",[model.id,JSON.stringify({...flags,quotes,rates})]);
    assert.deepEqual((await db.query("select show_in_quotes,show_in_rates from public.business_inventory where id=$1",[model.id])).rows[0],{show_in_quotes:quotes,show_in_rates:rates});
  }
  assert.equal(Number(model.stock_quantity),4);
  await logistics("link",{id:batchId,publishedAt:"2026-12-11T00:00:00Z"});
  const rateRow=(await db.query("select amount_bani from public.business_rates where inventory_id=$1 and status='active'",[model.id])).rows[0];
  assert.equal(rateRow.amount_bani,18000);
  const orderUnits=(await asset("list",{})).units.filter(unit=>registered.some(item=>item.id===unit.id));
  assert.equal(orderUnits.reduce((total,unit)=>total+unit.purchase_bani,0),100003);
  assert.ok(orderUnits.every(unit=>/^INV \d+-\d{3}$/.test(unit.unit_number)));
  const {id:group}=await logistics("group",{label:"Show Retro reutilizabil",units:registered.map(unit=>unit.id)});
  await production("project",{...allocation,title:"Retro test",starts:"2099-12-11T12:00"});
  const retroProject=(await production("list")).projects.find(item=>item.title==="Retro test");
  const retroRequest={id:group,project:retroProject.id,starts:"2099-12-11T12:00",minutes:60};
  await logistics("reserve",retroRequest);
  await logistics("reserve",{...retroRequest,id:cases[0].id});
  assert.equal((await production("list")).reservations.filter(item=>item.project_id===retroProject.id).reduce((sum,item)=>sum+Number(item.quantity),0),4);
  for(const box of cases) await logistics("loaded",{id:box.id,project:retroProject.id});
  await logistics("loaded",{id:cases[0].id,project:retroProject.id});
  const damaged=lots.members.find(member=>member.container_id===cases[0].id).unit_id;
  await assert.rejects(()=>asset("loaded",{id:damaged,project:retroProject.id}),{code:"22023"});
  await assert.rejects(()=>logistics("move",{id:cases[1].id,unit:damaged}),{code:"23514"});
  await logistics("fault",{id:cases[0].id,project:retroProject.id,unit:damaged});
  for(const box of cases) await logistics("returned",{id:box.id,project:retroProject.id});
  await logistics("move",{id:cases[1].id,unit:damaged});
  const records=(await logistics("history",{id:cases[0].id})).events;
  assert.equal(records.find(event=>event.kind==="loaded").snapshot.length,2);
  assert.equal(records.find(event=>event.kind==="returned").snapshot.find(item=>item.id===damaged).technical,"fault");
  assert.equal(Number((await logistics("acquisition",{id:batchId})).model.stock_quantity),3);
  const bootstrap = {model:testItem.id,quantity:1,series:[],packing:[]};
  await logistics("register",{...bootstrap,id:randomUUID(),mode:"existing"});
  assert.equal(await stock(),Number(testItem.stock_quantity));
  await logistics("register",{...bootstrap,id:randomUUID(),mode:"added"});
  assert.equal(await stock(),Number(testItem.stock_quantity)+1);
  const rejected=randomUUID();
  await assert.rejects(()=>logistics("register",{...order,id:rejected,title:"Lot incomplet",series:[],packing:[
    {quantity:5,type:"Flightcase",label:"Peste cantitate"},
  ]}),{code:"22023"});
  assert.equal(await logistics("acquisition",{id:rejected}),null);
  const internalId=randomUUID();
  await logistics("register",{id:internalId,mode:"new",title:"Laptop sintetic",assetKind:"it",quantity:1,series:[],packing:[]});
  const { model:internal }=await logistics("acquisition",{id:internalId});
  assert.equal(internal.asset_kind,"it");
  assert.equal(internal.asset_public,false);
  assert.equal(internal.asset_rentable,false);
  assert.equal(internal.asset_reservable,false);
  const led = async (operation,payload={})=>(await db.query("select public.business_technical_lots($1,$2) as result",
    [operation,JSON.stringify(payload)])).rows[0].result;
  const firstLot=randomUUID(), secondLot=randomUUID();
  await logistics("register",{id:firstLot,mode:"new",title:"Cabinete sintetice",category:"LED",quantity:36,series:[],
    packing:Array.from({length:6},(_,index)=>({quantity:6,type:"Flightcase",label:`LED test ${index+1}`}))});
  const {model:ledModel}=await logistics("acquisition",{id:firstLot});
  await logistics("register",{id:secondLot,mode:"added",model:ledModel.id,quantity:2,series:[],packing:[]});
  for(const [id,label] of [[firstLot,"Lot QA A"],[secondLot,"Lot QA B"]]) {
    await led("save",{id,label,color:"#D4AF37",maker:"",factory:"",notes:"",specs:{width:500,height:1000,caseCapacity:6}});
  }
  const ledInterval={project:retroProject.id,starts:"2099-12-11T12:00",minutes:60};
  const ready=(await led("availability",ledInterval)).cabinets;
  const first=ready.filter(item=>item.lot===firstLot), second=ready.filter(item=>item.lot===secondLot);
  assert.equal(first.length,36);
  assert.equal(new Set(first.map(item=>item.container)).size,6);
  const mix={...ledInterval,columns:2,rows:1,units:[first[0].id,second[0].id]};
  await assert.rejects(()=>led("reserve",mix),{code:"23514"});
  const screen={...ledInterval,columns:8,rows:3,units:first.slice(0,24).map(item=>item.id)};
  await led("reserve",screen);
  assert.equal((await led("availability",ledInterval)).cabinets.filter(item=>item.lot===firstLot).length,12);
  await assert.rejects(()=>led("reserve",screen),{code:"23514"});
  await led("pair",{id:firstLot,partner:secondLot,status:"conditional",notes:"Probă fictivă obligatorie"});
  await led("reserve",{...mix,units:[first.at(-1).id,second[0].id],exception:"Probă diagnostică aprobată"});
  assert.ok((await led("list")).plans.some(plan=>plan.approved_exception==="Probă diagnostică aprobată"));
  const staff = async (operation,payload={})=>(await db.query("select public.business_staff($1,$2) as result",
    [operation,JSON.stringify(payload)])).rows[0].result;
  const memberSpec={account:outsider,name:"Tehnician QA",access:"active",logistics:true,specialties:["LED","RF"]};
  const {id:person}=await staff("person",memberSpec);
  const {id:colleague}=await staff("person",{name:"Colaborator fără cont",access:"inactive",specialties:["Scenă"]});
  const {id:vehicle}=await staff("vehicle",{title:"Dubă fictivă",plate:"TEST-QA",technical:"ready",details:{vin:"privat"}});
  const custody=async(operation,data={})=>(await db.query("select public.business_custody($1,$2) as result",[operation,JSON.stringify(data)])).rows[0].result;
  const laptop=(await logistics("list")).acquisitionUnits.find(u=>u.acquisition_id===internalId).id;
  for(const [kind,id] of [["unit",laptop],["vehicle",vehicle]]){
    await custody(kind,{id,person});
    await assert.rejects(()=>custody(kind,{id,person}),{code:"23505"});
    const record=(await custody("list")).find(row=>row[kind]===id&&!row.returned_at);
    assert.equal(record.person,person);
    await asRole("authenticated",outsider);
    await assert.rejects(()=>custody("list"),{code:"42501"});
    await assert.rejects(()=>custody("return",{id:record.id}),{code:"42501"});
    await asRole("authenticated",admin);
    await custody("return",{id:record.id});
    await assert.rejects(()=>custody("return",{id:record.id}),{code:"22023"});
    await custody(kind,{id,person});
    assert.ok((await custody("list")).find(row=>row.id===record.id).returned_at);
  }
  await staff("trip",{project:retroProject.id,vehicle,person});
  await assert.rejects(()=>staff("trip",{project:retroProject.id,vehicle,person}),{code:"23514"});
  const {id:assignment}=await staff("assign",{project:retroProject.id,person,vehicle,duty:"Tehnician LED",fee:12500});
  const {id:otherAssignment}=await staff("assign",{project:retroProject.id,person:colleague,duty:"Scenă",fee:90000});
  await staff("cash",{id:assignment,kind:"payment",label:"Avans QA",amount:5000});
  await asRole("authenticated",outsider);
  await assert.rejects(()=>staff("list"),{code:"42501"});
  const own=await staff("mine");
  assert.equal(own.assignments.length,1);
  assert.equal(own.assignments[0].finance,null);
  assert.deepEqual(own.notices.map(item=>item.kind).sort(),["assigned","confirmation"]);
  await assert.rejects(()=>staff("respond",{id:otherAssignment,status:"confirmed"}),{code:"42501"});
  await staff("respond",{id:assignment,status:"confirmed"});
  assert.equal((await staff("scan",{id:cases[0].id})).scans[0].project_id,retroProject.id);
  assert.deepEqual((await logistics("lookup",{id:cases[0].id})).photos,[photo]);
  await assert.rejects(()=>logistics("lookup",{id:first[30].id}),{code:"42501"});
  await assert.rejects(()=>logistics("delete",{id:cases[0].id}),{code:"42501"});
  assert.equal((await staff("scan",{id:first[0].id})).scans.length,1);
  assert.deepEqual((await staff("scan",{id:first[30].id})).scans,[]);
  await assert.rejects(()=>asset("loaded",{id:first[30].id,project:retroProject.id}),{code:"42501"});
  await asset("loaded",{id:first[0].id,project:retroProject.id});
  await asset("returned",{id:first[0].id,project:retroProject.id});
  const calendarToken="84".repeat(32);
  const {id:feed}=await staff("feed",{scope:"person",person,token:calendarToken});
  await asRole("anon");
  const feedData=async()=> (await db.query("select public.business_calendar_feed($1) as value",[calendarToken])).rows[0].value;
  const visible=await feedData();
  assert.equal(visible.length,1);
  assert.equal(visible[0].id,assignment);
  assert.equal(visible[0].status,"confirmed");
  assert.ok(!JSON.stringify(visible).includes("12500"));
  await asRole("authenticated",outsider);
  await staff("revoke",{id:feed});
  assert.equal(await feedData(),null);
  await asRole("authenticated",admin);
  await staff("person",{...memberSpec,id:person,ownFinances:true});
  await asRole("authenticated",outsider);
  assert.deepEqual((await staff("mine")).assignments[0].finance,{fee:12500,paid:5000});
  await asRole("authenticated",admin);
  const eventSave=async data=>(await db.query("select public.business_event_save($1) as id",[JSON.stringify(data)])).rows[0].id;
  const flexible=await eventSave({title:"Solicitare fără dată",phone:"0000000000"});
  const eventDay={id:flexible,title:"Solicitare fără dată",phone:"0000000000",day:"2098-06-11"};
  await eventSave(eventDay);
  await db.query("select public.business_reserve_event_day($1,$2,1)",[flexible,internal.id]).then(
    ()=>assert.fail("Bunul intern nerezervabil a fost acceptat"), error=>assert.equal(error.code,"22023"));
  await db.query("select public.business_reserve_event_day($1,$2,1)",[flexible,ledModel.id]);
  const beforeMove=(await production("list")).reservations.find(item=>item.project_id===flexible);
  await eventSave({...eventDay,day:"2098-06-12",time:"16:00"});
  const afterMove=(await production("list")).reservations.find(item=>item.project_id===flexible);
  assert.equal(afterMove.id,beforeMove.id);
  assert.equal(Date.parse(afterMove.starts)-Date.parse(beforeMove.starts),86400000);
  await db.query("select public.business_unit_availability($1,false,'Motiv sintetic')",[first[30].id]);
  assert.equal((await asset("read",{id:first[30].id})).unit.technical,"fault");
  await db.query("select public.business_unit_availability($1,true,null)",[first[30].id]);
  const documentId=randomUUID();
  await db.query("select public.business_unit_resources($1,$2,'test.pdf','application/pdf',true)",[first[30].id,documentId]);
  const shared=(await db.query("select public.business_unit_resources($1,$2,null,null,false) as value",[first[31].id,documentId])).rows[0].value;
  assert.equal(shared[0].model_shared,true);
  assert.deepEqual((await db.query("select public.business_unit_resources($1,$2,null,null,false) as value",[registered[0].id,documentId])).rows[0].value,[]);
  const eventResource=async data=>(await db.query("select public.business_event_resource($1) as value",[JSON.stringify({...data,project:flexible})])).rows[0].value;
  const {id:crewOriginal}=await eventResource({operation:"assign",person});
  const {id:tripId}=await eventResource({operation:"trip",vehicle});
  const {id:crewReplacement}=await eventResource({operation:"assign",replace:crewOriginal,name:"Colaborator nou QA",phone:"0000000000"});
  const crewList=(await staff("list")).assignments.filter(item=>item.project_id===flexible);
  assert.equal(crewList.find(item=>item.id===crewOriginal).status,"cancelled");
  assert.equal(crewList.find(item=>item.id===crewReplacement).status,"pending");
  const conflicting=await eventSave({title:"Blocaj QA",day:"2098-06-13"});
  await db.query("select public.business_event_resource($1)",[JSON.stringify({operation:"trip",project:conflicting,vehicle})]);
  await assert.rejects(()=>eventSave({...eventDay,day:"2098-06-13",time:"16:00"}),{code:"23514"});
  assert.equal((await production("list")).reservations.find(item=>item.id===beforeMove.id).starts,afterMove.starts);
  const {id:spare}=await staff("vehicle",{title:"Test",plate:"SPARE-QA",technical:"ready",details:{}});
  await assert.rejects(()=>eventResource({operation:"replaceTrip",replace:tripId,original:vehicle,vehicle}),{code:"23514"});
  const change={operation:"replaceTrip",replace:tripId,original:vehicle,vehicle:spare};
  await eventResource(change);
  const readTrip=async()=>(await staff("list")).vehiclesBooked.find(row=>row.id===tripId);
  assert.equal((await readTrip()).vehicle_id,spare);
  await assert.rejects(()=>eventResource(change));
  await eventResource({...change,original:spare,operation:"removeTrip"});
  assert.equal(await readTrip(),undefined);
  await db.query("select public.business_container_replace($1,$2)",[cases[0].id,[first[31].id]]);
  const replaced=(await logistics("list")).members.filter(item=>item.container_id===cases[0].id);
  assert.deepEqual(replaced.map(item=>item.unit_id),[first[31].id]);
  const internalStock=async()=>(await db.query("select archived,stock_quantity from public.business_inventory where id=$1",[internal.id])).rows[0];
  await db.query("select public.business_retire_model($1,true)",[internal.id]);
  assert.deepEqual(await internalStock(),{archived:true,stock_quantity:"1.000"});
  await db.query("select public.business_retire_model($1,false)",[internal.id]);
  assert.deepEqual(await internalStock(),{archived:false,stock_quantity:"1.000"});

  await asRole("authenticated", outsider);
  await expectDenied("select public.business_rate_list_documents(null,null,null,null)");
  await expectDenied("select public.business_production('list','{}')");
  await expectDenied("select public.business_units('list','{}')");
  await expectDenied("select public.business_logistics('list','{}')");
  await expectDenied("select public.business_technical_lots('list','{}')");
  await expectDenied("select public.business_unit_media(null,null,null,null)");
  await expectDenied("select public.business_logistics_pdf(null,null,null)");
  await expectDenied("select public.business_equipment_intake('synthetic-intake',null)");
  for (const table of protectedTables) assert.deepEqual((await db.query(`select * from public.${table}`)).rows, []);
  await asRole(null);
  await db.query("update public.business_admins set active=false where user_id=$1", [admin]);
  await asRole("authenticated", admin);
  assert.equal((await db.query("select public.business_is_admin() as allowed")).rows[0].allowed, false);
  assert.deepEqual((await db.query("select * from public.business_quotes")).rows, []);
  console.log("OK · migrații PostgreSQL, RLS pentru anon/admin/cont neautorizat/revocat, sincronizare și conflicte, tarife și snapshot emis.");
} finally {
  await db.close();
}
