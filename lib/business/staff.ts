export type FeedEvent = {id:string;title:string;location:string;starts:string;ends:string;status:string};
export type CalendarFeedEvent=Omit<FeedEvent,"starts"|"ends">&{starts:string|null;ends:string|null;day?:string|null};
export type Assignment = FeedEvent & { project_id:string;person_id?:string;vehicle_id?:string|null;vehicle?:string|null;duty:string;
  instructions:string;fee_estimate?:number|null;cancellation_settled?:boolean;fee?:number|null;finance?:{fee:number|null;paid:number}|null };
export type StaffResult = {
  id?:string;active?:boolean;personId?:string;today?:string;
  people?:{id:string;pending_email?:string|null;account:string|null;name:string;contact:string;specialties:string[];access:string;own_finances:boolean;notes:string;logistics:boolean}[];
  vehicles?:{id:string;title:string;plate:string|null;technical:string;details:Record<string,string>}[];
  assignments?:Assignment[];
  vehiclesBooked?:{id:string;project_id:string;vehicle_id:string;driver_id:string|null;starts:string;ends:string}[];
  cash?:{id:string;assignment_id:string;kind:string;label:string;amount:number}[];
  absences?:{id:string;person_id:string;starts:string;ends:string}[];
  feeds?:{id:string;scope:string;person_id?:string|null}[];
  scans?:{project_id:string;project:string;label:string;code:string;technical:string;container:boolean}[];
  notices?:{id:string;kind:keyof typeof crewNotices;title:string;created_at:string}[];
};
export const crewNotices = {assigned:"Repartizare nouă", confirmation:"Confirmare solicitată", schedule:"Program modificat",
  location:"Locație modificată", cancelled:"Anulare"};
export const crewStatus = {proposed:"Propus",pending:"Așteaptă confirmare",confirmed:"Confirmat",declined:"Refuzat",cancelled:"Anulat",completed:"Finalizat"};
export const staffCalendarDate = new Intl.DateTimeFormat("ro-RO",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Bucharest"});
