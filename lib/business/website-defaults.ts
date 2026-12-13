import { PARTNERS } from "@/app/data/partners";
import { editorialTextPages, type EditorialDocument } from "./editorial-seed";

// Virtual sources remain read-only until an editor explicitly saves this record.
export function legacyDocuments(type:string):EditorialDocument[] {
  if(type==="partner") return PARTNERS.map(({id,name,...data})=>({
    ...data,_id:"partner-"+id,_type:type,_rev:"legacy",title:name,slug:{_type:"slug",current:id}
  }));
  if(type==="sitePage") return Object.entries(editorialTextPages).map(([key,data])=>({
    ...data,_id:"site-page-"+key,_type:type,_rev:"legacy",key
  }));
  return [];
}
