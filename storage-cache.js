// Guarda no aparelho as fotos baixadas do Supabase Storage para não baixar
// a mesma foto de novo a cada tela (economiza o tráfego "Egress" do plano grátis).
// - Vale por 2 dias; depois baixa de novo.
// - Quem envia ou apaga uma foto neste aparelho vê a mudança na hora.
const CACHE_NAME='fju-storage-fotos-v1';
const TTL_MS=2*24*60*60*1000;
const BUCKETS=new Set(['fju-fotos','fju-inscricoes-fotos','fju-coordenadores','fju-materias']);
const keyFor=(bucket,path)=>'https://fju-cache.local/'+encodeURIComponent(bucket)+'/'+String(path).split('/').map(encodeURIComponent).join('/');

async function openCache(){try{return 'caches' in globalThis?await caches.open(CACHE_NAME):null;}catch{return null;}}
async function readCached(bucket,path){
 const cache=await openCache();if(!cache)return null;
 try{
  const res=await cache.match(keyFor(bucket,path));if(!res)return null;
  const saved=Number(res.headers.get('x-fju-saved')||0);
  if(!saved||Date.now()-saved>TTL_MS){await cache.delete(keyFor(bucket,path));return null;}
  return await res.blob();
 }catch{return null;}
}
async function writeCached(bucket,path,blob){
 const cache=await openCache();if(!cache||!blob)return;
 try{await cache.put(keyFor(bucket,path),new Response(blob,{headers:{'content-type':blob.type||'application/octet-stream','x-fju-saved':String(Date.now())}}));}catch{}
}
async function forget(bucket,paths){
 const cache=await openCache();if(!cache)return;
 for(const p of paths||[]){try{await cache.delete(keyFor(bucket,p));}catch{}}
}

export function installStorageCache(client){
 if(!client?.storage||client.__fjuStorageCache)return client;
 client.__fjuStorageCache=true;
 // Ao sair da conta, apaga as fotos guardadas neste aparelho.
 try{client.auth?.onAuthStateChange?.(event=>{if(event==='SIGNED_OUT'&&'caches' in globalThis)void caches.delete(CACHE_NAME).catch(()=>{});});}catch{}
 const originalFrom=client.storage.from.bind(client.storage);
 client.storage.from=bucket=>{
  const api=originalFrom(bucket);
  if(!BUCKETS.has(bucket))return api;
  const download=api.download.bind(api),upload=api.upload.bind(api),update=api.update?.bind(api),remove=api.remove.bind(api),move=api.move?.bind(api);
  api.download=async(path,options)=>{
   if(options&&Object.keys(options).length)return download(path,options);
   const hit=await readCached(bucket,path);
   if(hit)return {data:hit,error:null};
   const result=await download(path,options);
   if(!result.error&&result.data)void writeCached(bucket,path,result.data);
   return result;
  };
  api.upload=async(path,file,options)=>{const r=await upload(path,file,options);await forget(bucket,[path]);return r;};
  if(update)api.update=async(path,file,options)=>{const r=await update(path,file,options);await forget(bucket,[path]);return r;};
  api.remove=async paths=>{const r=await remove(paths);await forget(bucket,paths);return r;};
  if(move)api.move=async(from,to,options)=>{const r=await move(from,to,options);await forget(bucket,[from,to]);return r;};
  return api;
 };
 return client;
}
