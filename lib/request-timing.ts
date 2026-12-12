/** Aggregate durations only: never include account IDs, queries or message text. */
export function requestTiming(){
 const start=performance.now(),entries:string[]=[];
 return {
  async measure<T>(name:string,work:()=>PromiseLike<T>):Promise<T>{
   const began=performance.now();try{return await work()}finally{entries.push(`${name};dur=${(performance.now()-began).toFixed(1)}`)}
  },
  header(){return [...entries,`total;dur=${(performance.now()-start).toFixed(1)}`].join(', ')},
 };
}
