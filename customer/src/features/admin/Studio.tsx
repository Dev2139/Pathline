import React,{useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {RichTextEditor,sanitizeRichHtml} from '@pathline/admin-portal';
import {Plus,History,Image,Scale,BookOpen,FileText} from 'lucide-react';
import {toast} from 'sonner';
import {customerApiClient as api} from '../../services/marketplaceService';
import {Creative,homeKeys,type Display} from './Published';
import './studio.css';
const root='/super-admin/cms/';
const content=root+'content';
const kinds:Record<string,string[]>={'website-sliders':['hero','section'],studio:['page','banner','announcement','navigation','footer','faq'],policies:['policy','agreement'],training:['sop']};
interface Summary{slides?:string[];id:string;slug:string;key:string;kind:string;type:string;title:string;status:string;draftVersion:number;publishedVersion?:number}
interface Version{_id:string;id:string;versionNumber:number;meta:Display&{language?:string};content:string;createdBy:string;approvedAt?:string;reviewerId?:string;submittedAt?:string;publishedAt?:string;effectiveDate?:string;expiresAt?:string;changeSummary?:string;isPublishedSnapshot:boolean}
interface Entry extends Summary{draft:Version;language:string}
interface Asset{_id:string;name:string;alt:string;mime:string;category:string;uses:number;bytes:number;createdAt:string;width?:number;height?:number}
interface Acceptance{_id:string;document:{title:string};versionNumber:number;actor:string;role:string;digest:string;acceptedAt:string;method:string}
const message=(e:unknown)=>toast.error(e instanceof Error?e.message:'Request failed');
const localTime=(iso?:string)=>iso?new Date(Date.parse(iso)-new Date(iso).getTimezoneOffset()*60000).toISOString().slice(0,16):'';
export function Pager({page,total,size,set}:{page:number;total:number;size:number;set:(n:number)=>void}){
 return <div className="tools"><button disabled={page<=1} onClick={()=>set(page-1)}>Previous</button><span>{page} / {Math.max(1,Math.ceil(total/size))} · {total} records</span><button disabled={page*size>=total} onClick={()=>set(page+1)}>Next</button></div>
}
function Resources({media}:{media:boolean}){
 const [audience,choose]=useState('CUSTOMER');
 const [version,selectVersion]=useState('');
 type Compliance={id:string;title:string;version:number;versionId:string;mandatory:boolean;reviewDate?:string;expiresAt?:string;acknowledgements:number};
 const summary=useQuery({queryKey:['studio','compliance',audience],enabled:!media,
   queryFn:()=>api.get<Compliance[]>(root+'compliance?audience='+audience,{cache:'no-store'}),gcTime:0,refetchInterval:60000});
 const [page,set]=useState(1),[q,search]=useState(''),[preview,show]=useState(''),[working,busy]=useState(false);
 const path=root+(media?'media':'acceptances');
 const data=useQuery({queryKey:['studio',path,page,q,version],queryFn:()=>api.get<{items:(Asset&Acceptance)[];total:number}>(path+'?page='+page+'&q='+encodeURIComponent(q)+'&version='+version,{cache:'no-store'}),gcTime:0});
 async function upload(e:React.FormEvent<HTMLFormElement>){
 e.preventDefault();const form=e.currentTarget;const d=new FormData(form);const file=d.get('asset') as File;
 if(file.size>1048576)return toast.error('Maximum file size is 1 MiB.');
 busy(true);try{
 const base64=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]!);r.onerror=reject;r.readAsDataURL(file)});
 await api.post(path,{base64,name:file.name,category:d.get('category'),alt:d.get('alt')});form.reset();await data.refetch();toast.success('Media saved');
 }catch(e){message(e)}finally{busy(false)}
 }
 return <div className="studio"><h1>{media?'Media library':'Acceptance register'}</h1>
 {!media&&<section className="panel">
 <div className="tools"><h2>Current versions</h2>
 <select aria-label="Document audience" value={audience} onChange={e=>{choose(e.target.value);selectVersion('');set(1)}}>
 {['CUSTOMER','LAB','AGENT','ADMIN'].map(a=><option key={a}>{a}</option>)}</select></div>
 {summary.isError?<button onClick={()=>void summary.refetch()}>Retry compliance summary</button>:summary.isLoading?'Loading…':!summary.data?.length?'No current documents for this audience.':
 <div className="grid gap-3 md:grid-cols-2">{summary.data.map(d=><button key={d.id} aria-pressed={version===d.versionId}
 onClick={()=>{selectVersion(d.versionId);set(1)}}>
 <strong>{d.title} · v{d.version}</strong> · {d.mandatory?'Required':'Optional'} · {d.acknowledgements} acknowledged
 {d.reviewDate&&<p className={Date.parse(d.reviewDate+'T00:00:00+05:30')<=Date.now()?'text-red-700':''}>Review due {d.reviewDate}</p>}
 {d.expiresAt&&<p className={Date.parse(d.expiresAt)<Date.now()+30*86400000?'text-red-700':''}>Expires {new Date(d.expiresAt).toLocaleDateString()}</p>}
 </button>)}</div>}
 <div className="tools">{version?<button onClick={()=>{selectVersion('');set(1)}}>Clear version filter</button>:<strong>History across all audiences and versions</strong>}</div>
 </section>}
 {media&&<><form onSubmit={upload} className="panel grid gap-3 sm:grid-cols-2"><input required type="file" name="asset" accept="image/png,image/jpeg,image/webp,application/pdf"/><input name="category" placeholder="Category" required/><input name="alt" placeholder="Alternative text or document title" required/><button className="primary" disabled={working}>Upload · up to 1 MiB</button></form>
 <input placeholder="Search name, category or description" value={q} onChange={e=>{search(e.target.value);set(1)}}/>{preview&&<img className="max-h-60 object-contain" src={preview} alt="Selected media preview"/>}</>}
 {data.isError?<button onClick={()=>void data.refetch()}>Retry loading register</button>:data.isLoading?<p>Loading…</p>:!data.data?.items.length?<p>No matching records.</p>:
 <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{data.data.items.map(r=><article key={r._id} className="panel">{media?<><b>{r.name}</b><p>{r.alt} · {r.category}</p><small>{r.mime} · {r.width && r.height && <>{r.width} × {r.height} px · </>}{r.bytes} bytes · {new Date(r.createdAt).toLocaleDateString()} · {r.uses} references</small>
 <div className="tools">{r.mime.startsWith('image/')&&<button onClick={()=>void api.get<{url:string}>(path+'/'+r._id).then(x=>show(x.url)).catch(message)}>Preview</button>}
 <button onClick={()=>void navigator.clipboard.writeText(r.mime==='application/pdf'?r._id:'/api/v1/content/media/'+r._id).then(()=>toast.success('Copied')).catch(message)}>{r.mime==='application/pdf'?'Copy PDF ID':'Copy URL'}</button>
 <button disabled={r.uses>0} onClick={()=>{if(confirm('Archive this unused asset?'))void api.delete(path+'/'+r._id).then(()=>data.refetch()).catch(message)}}>Archive</button></div></>:<>
 <b>{r.document?.title} · v{r.versionNumber}</b><p>{r.role} · {r.actor}</p><p>{new Date(r.acceptedAt).toLocaleString()} · {r.method}</p><small>SHA-256 {r.digest}</small></>}</article>)}</div>}
 <Pager page={page} total={data.data?.total??0} set={set} size={media?24:25}/></div>
}
function SlideOrder({items,refresh}:{items:Summary[];refresh:()=>Promise<void>}){
 const doc=items.find(x=>x.key==='homepage-slide-order');
 const heroes=items.filter(x=>x.kind==='hero'&&x.status!=='ARCHIVED');
 const [ids,set]=useState<string[]>(doc?.slides??[]),[busy,pending]=useState(false);
 const ordered=Array.from(new Set([...ids,...heroes.map(x=>x.id)])).filter(k=>heroes.some(x=>x.id===k));
 if(ordered.length<2)return null;
 function move(id:string,index:number){
 if(!ordered.includes(id)||index<0||index>=ordered.length)return;
 const updated=ordered.filter(k=>k!==id);updated.splice(index,0,id);set(updated)
 }
 async function save(){
 if(!confirm('Publish this slide order? Existing slide content and schedules will stay unchanged.'))return;
 pending(true);
 try{
 const input={type:'PAGE_SECTION',slug:'homepage-slide-order',title:'Homepage slide order',meta:{kind:'slide-order',slides:ordered},baseVersion:doc?.draftVersion};
 const saved=doc?await api.patch<{id:string}>(content+'/'+doc.id,input):await api.post<{id:string}>(content,input);
 const path=content+'/'+saved.id;
 const current=await api.get<Entry>(path);
 if(JSON.stringify(current.draft?.meta?.slides)!==JSON.stringify(ordered))throw Error('Order changed');
 await api.post(path+'/publish',{versionId:current.draft?._id});
 await refresh();toast.success('Slide order published');
 }catch(e){message(e)}finally{pending(false)}
 }
 return <details className="panel"><summary>Arrange hero slides</summary>{ordered.map((id,i)=><div className="tools cursor-move" key={id} draggable onDragStart={e=>e.dataTransfer.setData('text/plain',id)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();move(e.dataTransfer.getData('text/plain'),i)}}>
 <span>{i+1}. {heroes.find(h=>h.id===id)?.title}</span><button disabled={!i} onClick={()=>move(id,i-1)}>Up</button><button disabled={i===ordered.length-1} onClick={()=>move(id,i+1)}>Down</button>
 </div>)}<button disabled={busy} onClick={()=>void save()}>Publish order</button></details>
}
export function Studio({section}:{section:string}){
 const [id,select]=useState(''),[q,search]=useState(''),[page,set]=useState(1);
 const qc=useQueryClient();const options=kinds[section]??[];
 const list=useQuery({queryKey:['studio','list'],queryFn:()=>api.get<Summary[]>(content),enabled:!!options.length,gcTime:0});
 const entry=useQuery({queryKey:['studio','entry',id],queryFn:()=>api.get<Entry>(content+'/'+id),enabled:!!id,gcTime:0});
 if(!options.length)return <Resources media={section==='media'}/>;
 const rows=(list.data??[]).filter(x=>options.includes(x.kind)&&x.key!=='homepage-sliders'&&!x.key.startsWith('blog-')&&(x.title+' '+x.slug).toLowerCase().includes(q.toLowerCase()));
 async function refresh(next:string){await Promise.all([qc.invalidateQueries({queryKey:['studio']}),qc.invalidateQueries({queryKey:['published']})]);select(next)}
 const Icon=section==='training'?BookOpen:section==='policies'?Scale:section==='studio'?FileText:Image;
 return <div className="studio"><header className="tools"><Icon/><h1>{{training:'SOP and training',policies:'Policies and agreements',studio:'Website publishing','website-sliders':'Hero and homepage'}[section]}</h1>
 <button className="primary ml-auto" onClick={()=>select('')}><Plus size={16}/>New draft</button></header>
 {section==='website-sliders'&&list.data&&<SlideOrder key={list.data.find(x=>x.kind==='slide-order')?.draftVersion} items={list.data} refresh={()=>refresh(id)}/>}
 <div className="grid items-start gap-4 xl:grid-cols-[17rem_minmax(0,1fr)]">
 <aside className="panel"><input placeholder="Find a document" value={q} onChange={e=>{search(e.target.value);set(1)}}/>
 {list.isLoading?'Loading documents…':list.error?<button onClick={()=>void list.refetch()}>Retry</button>:rows.length===0?'No matching documents.':rows.slice((page-1)*10,page*10).map(x=><button key={x.id} className="w-full flex-col items-start text-left" aria-pressed={id===x.id} onClick={()=>select(x.id)}><b>{x.title}</b><small>{x.kind} · v{x.draftVersion} · {x.status}</small></button>)}
 <Pager page={page} total={rows.length} size={10} set={set}/></aside>
 {id&&entry.isError?<button onClick={()=>void entry.refetch()}>Retry document</button>:id&&!entry.data?<p>Loading draft…</p>:<Editor key={id+entry.data?.draft?._id+String(entry.data?.draft?.submittedAt)+String(entry.data?.draft?.approvedAt)+String(entry.data?.draft?.publishedAt)} options={options} data={id?entry.data:undefined} refresh={refresh}/>}
 </div></div>
}
function CompareVersions({versions}:{versions:Version[]}){
 const [before,setBefore]=useState(''),[after,setAfter]=useState('');
 if(versions.length<2)return null;
 const left=versions.find(v=>v.id===before)??versions[1]!;
 const right=versions.find(v=>v.id===after)??versions[0]!;
 function fields(v:Version):Record<string,unknown>{
   return {...v.meta,effectiveDate:v.effectiveDate,expiresAt:v.expiresAt};
 }
 const changes=[...new Set([...Object.keys(fields(left)),...Object.keys(fields(right))])]
   .filter(key=>JSON.stringify(fields(left)[key])!==JSON.stringify(fields(right)[key]));
 return <details><summary>Compare saved versions</summary>
 <p>{left.content===right.content?'Body unchanged':'Body changed'} · {changes.length} changed fields</p>
 <div className="grid gap-3 lg:grid-cols-2">{[left,right].map((v,index)=>
   <section key={index} className="min-w-0 rounded-lg border p-3">
     <label>{index?'Compare with':'Original'}
       <select value={v.id} onChange={e=>(index?setAfter:setBefore)(e.target.value)}>
         {versions.map(row=><option key={row.id} value={row.id}>v{row.versionNumber} · {row.changeSummary}</option>)}
       </select>
     </label>
     <dl>{changes.map(key=><div key={key}><dt className="font-semibold">{key}</dt><dd>{String(fields(v)[key]??'—')}</dd></div>)}</dl>
     <div className="mt-3 border-t pt-3" dangerouslySetInnerHTML={{__html:sanitizeRichHtml(v.content)}}/>
   </section>)}</div></details>
}
function Editor({options,data,refresh}:{options:string[];data?:Entry;refresh:(id:string)=>Promise<void>}){
 const v=data?.draft;const {title:heading,language:lang,...metadata}=v?.meta??{};
 const [title,name]=useState(heading??data?.title??''),[slug,address]=useState(data?.slug??''),[language,locale]=useState(lang??data?.language??'en');
 const [m,update]=useState<Display>({kind:data?.type==='POLICY'?'policy':options[0],audience:'CUSTOMER',active:true,...metadata});
 const [html,body]=useState(v?.content??''),[change,note]=useState(''),[from,start]=useState(localTime(v?.effectiveDate)),[until,end]=useState(localTime(v?.expiresAt));
 const [saving,busy]=useState(false),[mobile,viewport]=useState(false),[copy,duplicate]=useState(false),[dirty,mark]=useState(false);
 const path=content+'/'+data?.id; const history=useQuery({queryKey:['studio','history',data?.id],queryFn:()=>api.get<Version[]>(path+'/versions'),enabled:!!data,gcTime:0});
 const governed=['policy','agreement','sop'].includes(m.kind??'');const graphic=['hero','banner','announcement'].includes(m.kind??'');
 const field=(key:keyof Display,label:string,type='text',choices?:string[])=>{
 const value=m[key];
 return <label key={key}>{label}{type==='checkbox'?<input type="checkbox" checked={Boolean(value)} onChange={e=>update({...m,[key]:e.target.checked})}/>:choices?<select value={String(value??'')} onChange={e=>update({...m,[key]:e.target.value||undefined})}><option value="">Select</option>{choices.map(choice=><option key={choice}>{choice}</option>)}</select>:<input type={type} value={String(value??'')} onChange={e=>update({...m,[key]:e.target.value?(type==='number'?Number(e.target.value):e.target.value):undefined})}/>}</label>
 };
 async function action(op:string,versionId=v?._id){
 if(op!=='save'&&!confirm(op+' '+title+'?'))return;
 busy(true);try{
 const payload={title,slug,language,type:governed?'POLICY':m.kind==='faq'?'FAQ':'PAGE_SECTION',content:html,meta:m,changeSummary:change,baseVersion:v?.versionNumber,effectiveDate:from?new Date(from).toISOString():undefined,expiresAt:until?new Date(until).toISOString():undefined};
 const result=op==='save'?data&&!copy?await api.patch<{id:string}>(path,payload):await api.post<{id:string}>(content,payload):await api.post<{id:string}>(path+'/'+op,{versionId,baseVersion:v?.versionNumber});
 toast.success('Saved successfully');mark(false);await refresh(result.id??data!.id);
 }catch(e){message(e)}finally{busy(false)}
 }
 return <div className="min-w-0 space-y-4">
 <div className="panel" onChange={()=>mark(true)}>
 <div className="tools"><strong>{copy?'Duplicate':v?'Version '+v.versionNumber:'New draft'}</strong><small>{v?.createdBy} {v?.approvedAt?'· Approved '+new Date(v.approvedAt).toLocaleDateString():''}</small></div>
 <div className="grid gap-3 sm:grid-cols-2">
 <label>Content type<select disabled={!!data&&!copy} value={m.kind} onChange={e=>update({kind:e.target.value,active:true,audience:'CUSTOMER'})}>{options.map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Title<input value={title} onChange={e=>name(e.target.value)}/></label>
 <label>Identifier / URL slug<input disabled={!!data&&!copy} value={slug} onChange={e=>address(e.target.value)}/></label><label>Language<input value={language} onChange={e=>locale(e.target.value)}/></label>
 <label>Effective from · local time<input type="datetime-local" value={from} onChange={e=>start(e.target.value)}/></label><label>Expires · local time<input type="datetime-local" value={until} onChange={e=>end(e.target.value)}/></label>
 {governed?<>{field('category','Document category')}{field('audience','Audience','text',['CUSTOMER','LAB','AGENT','ADMIN'])}{field('summary','Summary')}{field('attachment','PDF asset ID')}{field('mandatory','Mandatory acknowledgement','checkbox')}{field('reaccept','Request fresh acceptance','checkbox')}{field('reviewDate','Review due','date')}</>:<>
 {field('priority','Display priority · lowest first','number')}{field('active','Visible','checkbox')}{field('city','City · blank for all')}{field('description','Description')}
 {m.kind==='section'?field('placement','Homepage section','text',homeKeys):<>{field('href','Link destination')}{graphic&&field('cta','Primary button label')}</>}
 {graphic&&<>{field('placement','Banner path · blank for all')}{field('promo','Promotional text')}{field('subtitle','Subheading')}{field('mobileTitle','Mobile heading')}{field('secondary','Secondary button label')}{field('secondaryHref','Secondary destination')}{field('mobileImage','Mobile image')}{field('tabletImage','Tablet image')}{field('align','Alignment','text',['left','center','right'])}{field('background','Background','color')}{field('color','Text colour','color')}{field('overlay','Overlay %','number')}{field('focalX','Horizontal focus %','number')}{field('focalY','Vertical focus %','number')}{m.kind==='hero'&&<>{field('autoplay','Autoplay carousel','checkbox')}{field('interval','Interval in seconds','number')}</>}</>}
 </>}
 {(graphic||m.kind==='page')&&<>{field('image','Image URL')}{field('alt','Image alternative text')}</>}
 {m.kind==='page'&&<>{field('seoTitle','SEO title')}{field('seoDescription','Meta description')}{field('canonical','Canonical URL')}{field('ogTitle','Open Graph title')}{field('ogDescription','Open Graph description')}{field('indexable','Allow indexing','checkbox')}</>}
 </div>
 {(governed||m.kind==='page'||m.kind==='faq')&&<RichTextEditor value={html} onChange={s=>{mark(true);body(s)}}/>}
 <label>Change summary<input value={change} onChange={e=>note(e.target.value)}/></label>
 <div className="tools"><button className="primary" disabled={!title||saving} onClick={()=>void action('save')}>Save as draft</button>
 {data&&!copy&&<><button onClick={()=>{duplicate(true);address('');name(title+' copy')}}>Duplicate</button>
 {governed&&!v?.approvedAt?<button disabled={saving||dirty||v?.isPublishedSnapshot} onClick={()=>void action(v?.submittedAt?'approve':'submit')}>{v?.submittedAt?'Approve after review':'Submit for review'}</button>:<button disabled={saving||dirty||v?.isPublishedSnapshot} onClick={()=>void action('publish')}>{from&&Date.parse(from)>Date.now()?'Schedule':'Publish'}</button>}
 <button disabled={saving} onClick={()=>void action('archive')}>Archive</button></>}</div>
 </div>
 <div className="panel"><div className="tools"><strong>Preview</strong><button onClick={()=>viewport(!mobile)}>{mobile?'Desktop':'Mobile'}</button></div>
 <div className="mx-auto max-w-full" style={{width:mobile?360:'100%'}}>{graphic?<Creative title={title} m={m} mobile={mobile} preview/>:<><h2>{title}</h2><p>{m.description}</p><div dangerouslySetInnerHTML={{__html:sanitizeRichHtml(html)}}/></>}</div></div>
 {data&&<div className="panel"><div className="tools"><History size={16}/><strong>Version history</strong></div>
 {history.isError?<button onClick={()=>void history.refetch()}>Retry version history</button>:<CompareVersions versions={history.data??[]}/>}
 {history.data?.map(r=><details key={r.id}><summary>v{r.versionNumber} · {r.createdBy} · {r.changeSummary} · {r.publishedAt?'Published':'Draft'}</summary>
 <p>{r.meta?.title} {r.reviewerId&&' · Reviewed by '+r.reviewerId}</p><div dangerouslySetInnerHTML={{__html:sanitizeRichHtml(r.content)}}/><button disabled={saving} onClick={()=>void action('restore',r.id)}>Restore as a new draft</button></details>)}</div>}
 </div>
}
