export type CabinetSpec = {
  width?:number; height?:number; pixelsX?:number; pixelsY?:number; caseCapacity?:number;
  rotate?:boolean; kg?:number; watts?:number; maxWatts?:number;
  pitch?:string; receiving?:string; module?:string; driver?:string; refresh?:string; brightness?:string;
  processor?:string; spares?:string;
};
export type TechnicalLot = {id:string;label:string;color:string;maker:string;factory_batch:string;specs:CabinetSpec;notes:string;model:string};
export type Cabinet = {id:string;lot:string;container:string|null};
export type TechnicalResult = {id?:string;lots?:TechnicalLot[];acquisitions?:{id:string;label:string}[];
  pairs?:{first_id:string;second_id:string;status:string;notes:string}[];
  plans?:{id:string;project_id:string;snapshot:Record<string,unknown>;approved_exception:string|null}[];
  cabinets?:Cabinet[]};

const gcd=(a:number,b:number):number=>b===0?a:gcd(b,a%b);
export function ledVariants(spec:CabinetSpec,wantedWidth:number,wantedHeight:number,rotated:boolean) {
  if (!spec.width || !spec.height || wantedWidth<=0 || wantedHeight<=0 || (rotated && !spec.rotate)) return [];
  const [baseX,baseY,pxX,pxY]=rotated?[spec.height,spec.width,spec.pixelsY,spec.pixelsX]:[spec.width,spec.height,spec.pixelsX,spec.pixelsY];
  const multiples=(total:number,step:number)=>[...new Set([Math.floor(total/step),Math.ceil(total/step)])].filter(value=>value>0);
  return multiples(wantedWidth,baseX).flatMap(columns=>multiples(wantedHeight,baseY).map(rows=>{
    const mmX=columns*baseX,mmY=rows*baseY,count=columns*rows;
    const widthPx=pxX?columns*pxX:null,heightPx=pxY?rows*pxY:null;
    const ratioX=widthPx??mmX,ratioY=heightPx??mmY;
    const divisor=gcd(ratioX,ratioY);
    return {columns,rows,mmX,mmY,count,widthPx,heightPx,ratio:`${ratioX/divisor}:${ratioY/divisor}`,
      area:mmX*mmY/1e6,exact:mmX===wantedWidth&&mmY===wantedHeight,
      minimum:spec.caseCapacity?Math.ceil(count/spec.caseCapacity):null};
  }));
}

export function selectCabinets(cabinets:Cabinet[],count:number) {
  const containers = new Map<string,Cabinet[]>();
  const loose:Cabinet[] = [];
  for (const cabinet of cabinets) {
    if (!cabinet.container) { loose.push(cabinet); continue; }
    const entries=containers.get(cabinet.container)??[];
    entries.push(cabinet);
    containers.set(cabinet.container,entries);
  }
  const ordered=[...containers.values()].sort((a,b)=>b.length-a.length).flat();
  const selected=[...ordered,...loose].slice(0,count);
  return {selected,cases:new Set(selected.flatMap(cabinet=>cabinet.container?[cabinet.container]:[])).size,
    loose:selected.filter(cabinet=>!cabinet.container).length,remaining:cabinets.length-selected.length};
}
