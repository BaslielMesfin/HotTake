import {NextRequest} from 'next/server';
import {accountApi} from '@/lib/account-api';
export const dynamic='force-dynamic';
export async function POST(req:NextRequest,{params}:{params:Promise<{operation:string}>}){return accountApi(req,(await params).operation)}
