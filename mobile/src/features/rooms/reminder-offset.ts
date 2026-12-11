// Formats the primary (smallest) reminder offset, in minutes, for the Settings "Default reminder" row.
export function offsetLabel(offsets:number[]){
 if(!offsets.length)return 'Off';
 const m=Math.min(...offsets);
 if(m%1440===0){const d=m/1440;return `${d} ${d===1?'day':'days'} before`;}
 if(m%60===0){const h=m/60;return `${h} ${h===1?'hour':'hours'} before`;}
 return `${m} min before`;
}
