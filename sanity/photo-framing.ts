// The PRO sliders show whole percentages. A displayed value is not a new Studio crop.
export function editPhoto<T extends object>(original:T,alt:string,x:number,y:number){
  if (![x,y].every(n=>Number.isFinite(n)&&n>=0&&n<=1)) throw Error("invalid");
  const old=(original as {hotspot?:{x?:number;y?:number;width?:number;height?:number}}).hotspot;
  const unchanged=(value:number,prior?:number)=>Math.round(value*100)===Math.round((prior??.5)*100);
  if(unchanged(x,old?.x)&&unchanged(y,old?.y)) return {...original,alt};
  return {...original,alt,hotspot:{_type:"sanity.imageHotspot",width:.1,height:.1,...old,
    x:unchanged(x,old?.x)?old?.x??.5:x,y:unchanged(y,old?.y)?old?.y??.5:y}};
}
