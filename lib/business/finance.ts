import type { ProductionData } from "./production";
import type { Assignment, StaffResult } from "./staff";

export const categories={supplier:"Furnizor",subcontract:"Subcontractor",transport:"Transport",fuel:"Combustibil",
  lodging:"Cazare",rental:"Închiriere de la terți",team:"Alte costuri de echipă",other:"Alte costuri directe"};

export function projectFinance(project:ProductionData["projects"][number],costs:ProductionData["costs"],
  assignments:Assignment[],cash:NonNullable<StaffResult["cash"]>,received:number,externalSuppliers:string[]=[]){
  const direct=costs.filter(c=>!c.mirror);
  const active=assignments.filter(a=>!["declined","cancelled"].includes(a.status));
  const closed=project.status==="completed";
  const settled=assignments.filter(a=>a.cancellation_settled&&!active.includes(a));
  const committed=active.filter(a=>a.status==="completed"||closed||a.status==="confirmed"&&project.status!=="cancelled");
  const fees=(people:Assignment[])=>people.reduce((s,a)=>s+(a.fee??0),0);
  const expenses=cash.reduce((s,c)=>s+(c.kind==="expense"?c.amount:0),0);
  const payments=cash.reduce((s,c)=>s+(c.kind==="payment"?c.amount:0),0);
  const budget=project.budget_revenue??project.revenue;
  const confirmed=closed||project.status==="confirmed"?project.revenue:0;
  const estimated=direct.reduce((s,c)=>s+c.estimated,active.reduce((s,a)=>s+(a.fee_estimate??a.fee??0),0));
  const actual=direct.reduce((s,c)=>s+(c.actual??0),fees(committed)+fees(settled)+expenses);
  const outflow=direct.reduce((s,c)=>s+c.paid,payments+expenses);
  const missingSuppliers=[...new Set(externalSuppliers)].filter(id=>!direct.some(c=>c.supplier_id===id));
  const mismatches=costs.filter(c=>c.mirror).filter(c=>{
    const amount=[...active,...settled].find(a=>a.id===c.mirror)?.fee??cash.find(row=>row.kind==="expense"&&row.id===c.mirror)?.amount;
    return amount==null||amount!==(c.actual??c.estimated);
  });
  const pending=missingSuppliers.length+mismatches.length+direct.filter(c=>!c.category||c.actual==null).length+active.filter(a=>a.fee==null).length+
    assignments.filter(a=>!active.includes(a)&&!a.cancellation_settled&&cash.some(c=>c.assignment_id===a.id&&c.kind==="payment")).length;
  return {budget,confirmed,estimated,actual,projected:budget-estimated,
    realized:closed&&!pending?confirmed-actual:null,outflow,balance:received-outflow,pending,missingSuppliers,mismatches:mismatches.map(c=>c.label)};
}
