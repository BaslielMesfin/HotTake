import type {Instrumentation} from 'next';
export const onRequestError:Instrumentation.onRequestError=async(error,_request,context)=>{
 const {recordError}=await import('./lib/monitoring');recordError(context.routeType==='route'?'route':'render',error);
};
