// Deliberately send categories only: browser errors can contain private user input.
if(process.env.NEXT_PUBLIC_ERROR_REPORTING==='true'){
 let reports=0;const report=(kind:'runtime'|'promise')=>{if(reports++>=5)return;void fetch('/api/diagnostics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind}),keepalive:true}).catch(()=>{})};
 window.addEventListener('error',()=>report('runtime'));
 window.addEventListener('unhandledrejection',()=>report('promise'));
}
