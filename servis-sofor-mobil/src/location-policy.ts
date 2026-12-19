type Candidate={timestamp:number;coords:{latitude:number;longitude:number;accuracy:number|null;speed:number|null}};
export function latestFresh<T extends Candidate>(points:T[],now=Date.now()):T|undefined{
 return points.filter(p=>Number.isFinite(p.timestamp)&&now-p.timestamp<=30000&&p.timestamp<=now+5000&&Number.isFinite(p.coords.latitude)&&Math.abs(p.coords.latitude)<=90&&Number.isFinite(p.coords.longitude)&&Math.abs(p.coords.longitude)<=180&&p.coords.accuracy!=null&&Number.isFinite(p.coords.accuracy)&&p.coords.accuracy>=0&&p.coords.accuracy<=100).slice().sort((a,b)=>b.timestamp-a.timestamp)[0];
}
