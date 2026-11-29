export function recordError(area:string,error:unknown){
 const id=crypto.randomUUID(),value=error as {name?:unknown;code?:unknown;digest?:unknown}|null;
 const clean=(v:unknown)=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(v)?v:undefined;
 // Never include request headers, full URLs, user input, exception messages or tokens.
 console.error(JSON.stringify({event:'hottakes_error',id,area,time:new Date().toISOString(),kind:clean(value?.name)||'Error',code:clean(value?.code),digest:clean(value?.digest)}));
 return id;
}
