import {mediaUrl} from './media';
export interface AvatarPerson {id?:string;handle?:string;name?:string;avatar?:string;googleAvatar?:string;sample?:boolean}
const palettes=[['#633a54','#b47d91','#d5b3b3'],['#294d5a','#6e9d9b','#bbd4c1'],['#514668','#9984b1','#c3b8d7'],['#755542','#b69774','#dbc5a5'],['#3b506c','#7b96b6','#bacdd9'],['#68414a','#ae7683','#ddb1af'],['#485c48','#8aab83','#c2d4ac'],['#674b68','#b38aa7','#dfb8ce']];
export function avatarGradient(person:AvatarPerson){let hash=2166136261;for(const char of person.id||person.handle||person.name||'guest'){hash=Math.imul(hash^char.charCodeAt(0),16777619)>>>0}const colors=palettes[hash%palettes.length];return `linear-gradient(${125+hash%55}deg,${colors[0]},${colors[1]} 58%,${colors[2]})`}
export function avatarSource(person:AvatarPerson){if(person.sample)return undefined;if(person.avatar&&ownedAvatar(person.avatar,person.id))return mediaUrl(person.avatar);if(person.googleAvatar){try{const url=new URL(person.googleAvatar);if(url.protocol==='https:'&&url.hostname.endsWith('.googleusercontent.com'))return url.href}catch{}}return undefined}
export function avatarInitials(person:AvatarPerson){return (person.name||person.handle||'').trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase()}

export function ownedAvatar(path:string,id?:string){const match=/^([a-f0-9-]{36})\/[a-f0-9-]{36}\.webp$/i.exec(path);return !!match&&(!id||match[1]===id)}
