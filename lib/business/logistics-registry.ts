import type { Inventory } from "./database";
import type { EditorialImage } from "@/sanity/content-types";

export const registryPath = "/gestiune/logistica";
export type LogisticsContainer = { id:string; code:string; label:string; type:string; acquisition_id:string|null;
  capacity:number|null; photos:string[]; location:string; technical:string; dimensions:string; weight_kg:number|null; notes:string;photo_id:string|null;
  billable_model_id:string|null };
export type LogisticsGroup = {id:string;label:string;units:string[]};
export type LogisticsResult = {
  id?:string; container?:boolean; photos?:string[]; photoId?:string|null; types?:string[]; containers?:LogisticsContainer[]; groups?:LogisticsGroup[];
  members?:{unit_id:string;container_id:string}[];
  acquisitionUnits?:{id:string;acquisition_id:string}[];
  model?:Inventory;
  details?:{mode:string;categoryId:string;description:string;manufacturer:string;showStock:boolean;photo?:EditorialImage;
    gallery?:(EditorialImage & {_key:string})[]};
  events?:{kind:string;project_id:string|null;created_at:string;snapshot:unknown}[];
};
