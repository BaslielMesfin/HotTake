'use client';
import {useApp} from './app-context';
export default function LoadMore(){const{state,loadMore,loadingMore}=useApp();return state.pageInfo?.hasMore?<button className="secondary load-more" disabled={loadingMore} onClick={()=>void loadMore()}>{loadingMore?'Loading…':'Load more takes'}</button>:null}
