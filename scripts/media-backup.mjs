import fs from 'node:fs';
import path from 'node:path';
import {createClient} from '@supabase/supabase-js';
import {exportMedia,verifyMedia} from './lib/media-backup.mjs';
const [mode,...args]=process.argv.slice(2);let envFile,output,run=false;for(let i=0;i<args.length;i++){if(args[i]==='--env-file')envFile=args[++i];else if(args[i]==='--output')output=args[++i];else if(args[i]==='--run')run=true;else throw Error('Unknown backup option.')}
if(mode==='verify'){if(!output)throw Error('Provide --output with the existing backup folder.');const result=await verifyMedia(path.resolve(output));console.log('Verified media files:',result.files);process.exit(0)}
if(mode!=='export')throw Error('Usage: npm run media:backup -- export --env-file file --output NEW-FOLDER [--run], or verify --output FOLDER');
if(!envFile||!fs.existsSync(envFile))throw Error('Provide an explicit --env-file; the script does not automatically load local credentials.');process.loadEnvFile(envFile);
const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key)throw Error('Supabase configuration is missing.');const origin=new URL(url);if(origin.username||origin.password||origin.search||origin.hash)throw Error('Invalid Supabase origin.');
if(!output)throw Error('Choose a new output folder inside a protected backup location.');const directory=path.resolve(output);if(fs.existsSync(directory))throw Error('The output folder already exists. Backups are never overwritten.');if(!fs.existsSync(path.dirname(directory)))throw Error('Create the parent backup directory first.');
if(!run){console.log('Plan only: export media files and a checksummed manifest into a NEW folder. No network requests or exports were made. Add --run when ready.');process.exit(0)}
const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});try{const manifest=await exportMedia(db.storage.from('media'),directory);console.log('Media export complete. Files:',manifest.files.length);console.log('This is a media backup only; pair it with the database backup and an isolated restore drill.')}catch{console.error('Media export failed. Keep the incomplete manifest for investigation; do not treat it as a usable backup.');process.exitCode=1}
