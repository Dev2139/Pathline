import React,{useEffect,useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {Link,useLocation,useParams} from 'react-router-dom';
import {customerApiClient as api} from '../../services/marketplaceService';
import {useLocationStore} from '../../stores/locationStore';
import {useAuthStore} from '../../stores/authStore';
import {MainLayout} from '../../layouts/MainLayout';
import {toast} from 'sonner';

export interface Display {
 slides?:string[];kind?:string; title?:string; subtitle?:string; promo?:string; description?:string; mobileTitle?:string;
 image?:string; mobileImage?:string;tabletImage?:string;alt?:string;focalX?:number;focalY?:number;
 align?:'left'|'center'|'right';background?:string;color?:string;overlay?:number;
 cta?:string;href?:string;secondary?:string;secondaryHref?:string;priority?:number;city?:string;
 placement?:string;active?:boolean;autoplay?:boolean;interval?:number;audience?:string;category?:string;
 summary?:string;attachment?:string;mandatory?:boolean;reaccept?:boolean;reviewDate?:string;
 seoTitle?:string;seoDescription?:string;canonical?:string;indexable?:boolean;ogTitle?:string;ogDescription?:string;
}
export interface Release {id:string;versionId:string;key:string;slug:string;title:string;version:number;type:string;meta:Display;content:string;digest?:string;publishedAt:string;effectiveDate?:string;expiresAt?:string;acceptedAt?:string;priorAcceptance?:boolean}
function safe(v?:string){return v&&/^(\/(?![\\/])|https:\/\/)/.test(v)&&!/[\\\s]/.test(v)?v:undefined}
export function usePublished(){
 const city=useLocationStore(s=>s.selectedLocation?.cityName);
 const q=useQuery({queryKey:['published','web'],queryFn:()=>api.get<Release[]>('/content/published',{cache:'no-store'}),staleTime:15000,refetchInterval:30000,retry:1});
 const items=(q.data??[]).filter(r=>(!r.expiresAt||Date.parse(r.expiresAt)>Date.now())&&(!r.meta.city||r.meta.city.toLowerCase()===city?.toLowerCase())).sort((a,b)=>(a.meta.priority??100)-(b.meta.priority??100));
 return {...q,items};
}
export function Creative({title,m,mobile=false,preview=false}:{title:string;m:Display;mobile?:boolean;preview?:boolean}){
 return <section className="relative isolate mx-auto max-w-[1360px] overflow-hidden rounded-2xl px-6 py-10 sm:px-12" style={{background:m.background??'#ffcc00',color:m.color??'#101828',textAlign:m.align}}>
 {safe(m.image)&&<picture className="absolute inset-0 -z-20">{m.mobileImage&&<source media="(max-width:639px)" srcSet={safe(m.mobileImage)}/>}{m.tabletImage&&<source media="(max-width:1023px)" srcSet={safe(m.tabletImage)}/>}<img alt={m.alt??''} className="h-full w-full object-cover" style={{objectPosition:(m.focalX??50)+'% '+(m.focalY??50)+'%'}} src={safe(mobile?m.mobileImage||m.image:m.image)}/></picture>}
 <div className="absolute inset-0 -z-10 bg-black" style={{opacity:(m.overlay??0)/100}}/>
 <strong className="text-sm uppercase tracking-wide">{m.promo}</strong>
 <h2 className="my-3 break-words text-3xl font-extrabold sm:text-4xl">{m.mobileTitle?<><span className={mobile?'':'sm:hidden'}>{m.mobileTitle}</span>{!mobile&&<span className="hidden sm:inline">{title}</span>}</>:title}</h2>
 <strong>{m.subtitle}</strong><p className="mt-2">{m.description}</p>
 {[[m.cta,m.href],[m.secondary,m.secondaryHref]].map(([label,url],i)=>label&&safe(url)?<a key={i} href={preview?undefined:safe(url)} className={'mt-4 mr-2 inline-block rounded-xl px-5 py-3 font-bold '+(i?'bg-white text-slate-900':'bg-slate-900 text-white')}>{label}</a>:null)}
 </section>
}
function legacy(rows:Release[]){
 try{const r=rows.find(x=>x.key==='homepage-sliders');if(!r)return [];
 const list=JSON.parse(r.content) as Array<{id:string;isActive:boolean;heading:string;order:number;imageUrl:string;description:string;tag:string;ctaLabel:string;ctaHref:string}>;
 return list.filter(x=>x.isActive).sort((a,b)=>a.order-b.order).map(x=>({...r,id:x.id,title:x.heading,meta:{image:x.imageUrl,description:x.description,promo:x.tag,cta:x.ctaLabel,href:x.ctaHref} as Display}));
 }catch{return []}
}
export const homeKeys=['hero','explore','packages','tests','life-stages','journey','trust','reviews'];
export function ManagedHome({children}:{children:React.ReactNode}){
 const {items}=usePublished();const [i,setI]=useState(0);const [paused,pause]=useState(false);
 const order=items.find(r=>r.key==='homepage-slide-order')?.meta.slides??[];
 const rank=(id:string)=>order.includes(id)?order.indexOf(id):order.length;
 const modern=items.filter(x=>x.meta.kind==='hero').sort((a,b)=>rank(a.id)-rank(b.id));
 const slides=modern.length?modern:legacy(items);const slide=slides[i%slides.length];const first=slides[0]?.meta;
 useEffect(()=>{if(paused||slides.length<2||first?.autoplay===false||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const timer=setInterval(()=>setI(x=>x+1),(first?.interval??6)*1000);return()=>clearInterval(timer)},[paused,slides.length,first?.interval,first?.autoplay]);
 const blocks=React.Children.toArray(children).map((node,index)=>{
 const name=homeKeys[index];const config=items.find(x=>x.meta.kind==='section'&&x.meta.placement===name);
 return {id:name,order:config?.meta.priority??(index+1)*10,node:config?.meta.active===false?null:<>{config&&<header className="mx-auto max-w-7xl p-4"><h2 className="text-2xl font-bold">{config.title}</h2>{config.meta.description}</header>}
 {index===0&&slide&&<div className="p-3"><Creative title={slide.title} m={slide.meta}/>{slides.length>1&&<div className="flex justify-center gap-3 p-2">{slides.map((s,k)=><button key={s.id} aria-label={s.title} aria-pressed={k===i%slides.length} className="rounded-full px-3 py-1 aria-pressed:bg-yellow-400" onClick={()=>setI(k)}>{k+1}</button>)}<button onClick={()=>pause(!paused)}>{paused?'Play':'Pause'}</button></div>}</div>}{index===0&&slide?null:node}</>};
 });
 return <>{blocks.sort((a,b)=>a.order-b.order).map(b=><React.Fragment key={b.id}>{b.node}</React.Fragment>)}</>
}
export function SiteStrip({footer=false}:{footer?:boolean}){
 const {items}=usePublished();const {pathname}=useLocation();
 const links=items.filter(r=>footer?r.type==='POLICY'||r.meta.kind==='footer':r.meta.kind==='navigation');
 const banners=items.filter(r=>!footer&&['banner','announcement'].includes(r.meta.kind??'')&&(!r.meta.placement||r.meta.placement===pathname));
 return <>{links.length>0&&<nav className="flex flex-wrap justify-center gap-4 bg-slate-50 p-3 text-sm font-semibold">{links.map(r=><div key={r.id}>{r.type==='POLICY'?<Link to={'/pages/'+r.slug}>{r.title}</Link>:<a href={safe(r.meta.href)}>{r.title}</a>} {r.meta.description}</div>)}</nav>}
 {banners.map(b=><Creative key={b.id} title={b.title} m={b.meta}/>)}</>
}
function Attachment({path,id}:{path:string;id:string}){
 return <button type="button" className="underline" onClick={async()=>{
 try{
 const file=await api.get<{base64:string;mime:string}>(path+'/files/'+id,{cache:'no-store'});
 const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(file.base64),ch=>ch.charCodeAt(0))],{type:file.mime}));
 const a=document.createElement('a');a.href=url;a.download='Pathline.'+file.mime.split('/')[1];a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
 }catch{toast.error('Attachment unavailable')}
 }}>Download attachment</button>
}
function Body({row,path}:{row:Release;path?:string}){
 return <article className="min-w-0 break-words"><h2 className="text-2xl font-bold">{row.title}</h2>
 <small>Version {row.version} · Effective {row.effectiveDate||row.publishedAt?new Date(row.effectiveDate||row.publishedAt).toLocaleDateString('en-IN'):'on publication'}</small>
 {row.meta.summary&&<p>{row.meta.summary}</p>}
 {row.meta.image&&<img src={safe(row.meta.image)} alt={row.meta.alt??''} className="my-4 max-h-72 object-contain"/>}
 <div className="my-4 space-y-3 overflow-auto [&_a]:underline [&_h2]:text-xl [&_h2]:font-bold [&_li]:ml-6 [&_ul]:list-disc" dangerouslySetInnerHTML={{__html:row.content}}/>
 {row.meta.attachment&&(path?<Attachment path={path} id={row.meta.attachment}/>:<a className="underline" href={'/api/v1/content/media/'+row.meta.attachment}>Open attachment</a>)}
 </article>
}
export function ManagedPage({fallback}:{fallback?:React.ReactNode}){
 const {slug}=useParams();const {pathname}=useLocation();const {items,isLoading,error,refetch}=usePublished();
 const row=items.find(x=>x.slug===(slug??pathname.slice(1))&&(x.type==='POLICY'||['page','faq'].includes(x.meta.kind??'')||x.key.startsWith('blog-')));
 useEffect(()=>{if(!row)return;const original=document.title;document.title=row.meta.seoTitle||row.title;
 const tags:HTMLElement[]=[];
 for(const [name,content] of Object.entries({description:row.meta.seoDescription,'og:title':row.meta.ogTitle,'og:description':row.meta.ogDescription,'og:image':row.meta.image,robots:row.meta.indexable===false?'noindex':undefined})){
 if(content){const tag=document.createElement('meta');tag.setAttribute(name.startsWith('og:')?'property':'name',name);tag.content=content;document.head.append(tag);tags.push(tag)}}
 if(safe(row.meta.canonical)){const link=document.createElement('link');link.rel='canonical';link.href=row.meta.canonical!;document.head.append(link);tags.push(link)}
 return()=>{document.title=original;tags.forEach(t=>t.remove())}
 },[row]);
 if(!row&&fallback&&!isLoading)return <>{fallback}</>;
 return <MainLayout><div className="mx-auto max-w-4xl p-6">{row?<Body row={row}/>:isLoading?'Loading page…':error?<button onClick={()=>void refetch()}>Retry loading page</button>:'Page unavailable'}</div></MainLayout>
}
export function Agreements({audience}:{audience:string}){
 const user=useAuthStore(s=>s.user?.id);const client=useQueryClient();const key=['published','agreements',audience,user];const path='/content/agreements/'+audience;
 const [checked,set]=useState('');const [pending,busy]=useState(false);
 const q=useQuery({queryKey:key,queryFn:()=>api.get<Release[]>(path,{cache:'no-store'}),enabled:!!user,gcTime:0,refetchInterval:30000,retry:false});
 if(!user)return null;
 if(q.error)return <button className="p-2 text-sm" onClick={()=>void q.refetch()}>Retry loading agreements</button>;
 if(!q.data?.length)return null;
 return <section className="mx-auto my-3 max-w-6xl rounded-xl border bg-white p-4 text-sm"><strong>Agreements and training</strong>
 {q.data.map(row=><details key={row.versionId} className="my-2 border-t pt-2"><summary className="cursor-pointer">{row.title} · {row.acceptedAt?'Acknowledged':row.meta.mandatory&&(!row.priorAcceptance||row.meta.reaccept)?'Action required':'Review'}</summary>
 <Body row={row} path={path}/>{!row.acceptedAt&&<><label><input type="checkbox" checked={checked===row.versionId} onChange={e=>set(e.target.checked?row.versionId:'')}/> I have read and {row.meta.kind==='sop'?'acknowledge':'accept'} this version.</label>
 <button disabled={pending||checked!==row.versionId} className="m-2 rounded-lg bg-yellow-400 px-4 py-2 font-bold disabled:opacity-50" onClick={async()=>{
 busy(true);try{await api.post(path,{versionId:row.versionId,slug:row.slug,digest:row.digest,accepted:true});set('');await client.invalidateQueries({queryKey:key})}catch{toast.error('Unable to record acceptance. Reload and review the current version.')}finally{busy(false)}
 }}>Confirm</button></>}</details>)}</section>
}

export function ReviewQueue(){
 const path='/content/review',user=useAuthStore(s=>s.user?.id);
 const q=useQuery({queryKey:['legal-review',user],queryFn:()=>api.get<(Release&{author:string;change:string})[]>(path,{cache:'no-store'}),gcTime:0,refetchInterval:30000,retry:false});
 return <section className="mx-auto my-4 max-w-6xl rounded-xl bg-white p-4"><h2 className="font-bold">Legal review</h2>
 {q.error?<button onClick={()=>void q.refetch()}>Retry loading submissions</button>:q.isLoading?'Loading submissions...':!q.data?.length?'No pending submissions':q.data.map(row=>
 <details key={row.versionId}><summary>{row.title} / {row.meta.audience} / v{row.version}</summary>
 <p>Submitted by {row.author}. {row.change}</p><p>{row.meta.mandatory?'Mandatory':'Optional'} {row.meta.reaccept?' / Reacceptance required':''} {row.expiresAt&&' / Expires '+row.expiresAt}</p>
 <Body row={row} path={path}/>
 <button className="rounded-lg bg-yellow-400 p-2 font-bold" onClick={async()=>{
 if(!confirm('Approve version '+row.version+' for publication?'))return;
 try{await api.post(path+'/'+row.id,{versionId:row.versionId});await q.refetch()}catch{toast.error('Approval failed. Check the current submission.')}
 }}>Approve for publication</button></details>)}</section>
}
