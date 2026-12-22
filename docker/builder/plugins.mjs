// Plugin discovery. One folder per plugin; see docs/BUILDER-PLUGINS.md.
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
export const builderApi=1;
const idPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/,filePattern=/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*\.(?:js|css|html|svg|png|webp)$/;
export async function loadPlugins(sources){
 const found=[];
 for(const {root,trusted}of sources)for(const entry of (await fs.readdir(root,{withFileTypes:true}).catch(()=>[])).sort((a,b)=>a.name.localeCompare(b.name))){
  if(!entry.isDirectory()||!idPattern.test(entry.name))continue;
  const plugin={id:entry.name,name:entry.name,version:'',description:'',directory:path.join(root,entry.name),trusted,styles:[],templates:[],default:true};
  try{
   const manifest=JSON.parse(await fs.readFile(path.join(plugin.directory,'plugin.json'),'utf8'));
   if(manifest.builderApi!==builderApi)throw Error('需要编辑器接口版本 '+manifest.builderApi+'，当前为 '+builderApi);
   if(found.some(p=>p.id===plugin.id))throw Error('插件编号重复');
   const files=[manifest.editor,...(manifest.styles??[]),...(manifest.templates??[]).flatMap(t=>[t.html,t.css])].filter(Boolean);
   for(const file of files){if(!filePattern.test(file))throw Error('文件名无效：'+file);await fs.access(path.join(plugin.directory,file));}
   Object.assign(plugin,{name:String(manifest.name??plugin.id),version:String(manifest.version??''),description:String(manifest.description??''),editor:manifest.editor,styles:manifest.styles??[],templates:manifest.templates??[],default:manifest.enabledByDefault!==false});
   if(manifest.server){
    // Code running on the server must ship with the reviewed source, never from the writable data directory.
    if(!trusted)throw Error('服务端插件须放在源码 docker/builder/plugins 中');
    plugin.dynamic=(await import(pathToFileURL(path.join(plugin.directory,manifest.server)))).dynamic;
   }
  }catch(error){plugin.error=error.code==='ENOENT'?'缺少文件：'+path.basename(error.path??''):error.message;console.error('Builder plugin skipped:',plugin.id,plugin.error);}
  found.push(plugin);
 }
 return found;
}
export function pluginFile(plugins,name){
 const [id,file,...rest]=name.split('/'),plugin=plugins.find(p=>p.id===id&&!p.error);
 return plugin&&!rest.length&&filePattern.test(file??'')?path.join(plugin.directory,file):null;
}
