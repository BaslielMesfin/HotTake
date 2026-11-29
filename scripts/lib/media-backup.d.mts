export interface MediaBackupFile {path:string;bytes:number;sha256:string}
export interface MediaBackupManifest {version:number;bucket:string;status:'incomplete'|'complete';startedAt:string;completedAt?:string;files:MediaBackupFile[]}
export interface BackupStorage {list:(prefix:string,options?:unknown)=>Promise<{data?:{name:string;id?:string|null}[];error:unknown}>;download?:(key:string)=>Promise<{data?:{arrayBuffer:()=>Promise<ArrayBuffer>};error:unknown}>}
export function safeMediaPath(value:unknown):string;
export function mediaHash(bytes:Uint8Array):string;
export function exportMedia(storage:BackupStorage,directory:string):Promise<MediaBackupManifest>;
export function verifyMedia(directory:string):Promise<{files:number;completedAt:string}>;
