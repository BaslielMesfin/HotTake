import HotTakes from '@/components/hot-takes';
export default async function Take({params}:{params:Promise<{id:string}>}){const {id}=await params;return <HotTakes initialTake={id}/>}
