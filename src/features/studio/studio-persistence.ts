
import {invoke,isTauri} from '@tauri-apps/api/core';
import {validateProject} from '../../../tools/layer_model.mjs';
import {MAX_PROJECT_BYTES} from './studio-project';
import type {Project} from './studio-types';
export async function saveStudioProject(p:Project):Promise<boolean>{
 validateProject(p);
 const json=JSON.stringify(p,null,2);
 if(new TextEncoder().encode(json).length>MAX_PROJECT_BYTES)throw Error('Project exceeds 36 MiB.');
 const filename=(p.name.replace(/[^a-z0-9._-]/gi,'_').slice(0,100)||'watchface')+'.chronocraft.json';
 if(isTauri())return invoke<boolean>('save_studio_project',{filename,json});
 const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
 try{const a=document.createElement('a');a.href=url;a.download=filename;a.click();}finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return true;
}
