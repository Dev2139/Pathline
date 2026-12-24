import React,{useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {toast} from 'sonner';
import {RefreshCw} from 'lucide-react';
import {customerApiClient as api} from '../../services/marketplaceService';
import {Pager} from './Studio';
import './studio.css';

const base='/super-admin/oversight/';
const tabs:Record<string,string[]>={monitor:['bookings','samples','reports','receivers'],ledger:['payments','settlements','earnings','payouts','rules'],delivery:['sms','otp']};
const alerts:Record<string,Record<string,string>>={bookings:{pending:'Unaccepted assignments',transit:'In transit · no update for 2h',history:'History mismatch',missing:'Release SMS not recorded'},reports:{overdue:'Past expected completion'},receivers:{unconfigured:'No active receiving desk'},sms:{delivery:'Failed or uncertain delivery'}};
type Row={_id:string}&Record<string,unknown>;
interface Day{_id:string;count:number;gross?:number;completed?:number}
interface Result{items:Row[];groups:{_id:string;count:number}[];totals:Record<string,number>;testMode?:boolean;trend?:Day[]}
function Trend({days,select}:{days:Day[];select:(date:string)=>void}){
 if(!days.length)return null;
 const peak=Math.max(1,...days.map(d=>d.gross??d.count));
 return <details className="panel" open>
   <summary className="cursor-pointer font-bold">{days[0]?.gross===undefined?'Bookings by day':'Successful payments by creation date'} · IST</summary>
   <p>Latest 31 days with matching records. Select a date to view its records.</p>
   <div className="mt-3 grid max-h-64 gap-2 overflow-y-auto">
   {days.map(d=><button key={d._id} className="grid grid-cols-[auto_1fr] items-center gap-x-3 text-left" onClick={()=>select(d._id)}>
     <time dateTime={d._id}>{d._id}</time>
     <span className="text-right">{d.gross===undefined?d.completed+' completed of '+d.count:money(d.gross)}</span>
     <span className="col-span-2 h-2 overflow-hidden rounded bg-slate-100">
       <span className="block h-full rounded" style={{background:'var(--gold)',width:(d.gross??d.count)*100/peak+'%'}}/>
     </span>
   </button>)}
   </div>
 </details>
}
const money=(n:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n/100);
const display=(key:string,v:unknown):string=>v==null?'—':key.endsWith('Paise')?money(Number(v)):key.endsWith('At')||key.startsWith('effective')?new Date(String(v)).toLocaleString('en-IN'):Array.isArray(v)?v.map(x=>x.eventType+' · '+new Date(x.timestamp).toLocaleString()).join(' / '):typeof v==='object'?Object.entries(v).map(([k,x])=>k+' '+display(k,x)).join(' · '):String(v);
const label=(v:string)=>v.replace(/Paise$/,'').replace(/([a-z])([A-Z])/g,'$1 $2').replaceAll('_',' ');
const date=(d:Date)=>d.toISOString().slice(0,10);
export function period(k:string,time=Date.now()){
 const now=new Date(time+19800000);const y=now.getUTCFullYear(),m=now.getUTCMonth();const ago=(days:number)=>date(new Date(+now-days*86400000));
 if(k==='Yesterday')return [ago(1),ago(1)] as const;
 return [k==='Month'?date(new Date(Date.UTC(y,m,1))):k==='Financial year'?date(new Date(Date.UTC(m<3?y-1:y,3,1))):ago(k==='Today'?0:k==='7 days'?6:29),date(now)] as const;
}
export function Oversight({section}:{section:string}){
 const options=tabs[section]!;const [view,change]=useState(options[0]!);
 const [q,search]=useState(''),[status,filter]=useState(''),[issue,alert]=useState(''),[page,set]=useState(1),[order,sort]=useState('desc');
 const [from,start]=useState(''),[to,end]=useState(''),[desk,select]=useState<Row>();
 const params=new URLSearchParams({page:String(page),q,status,issue,order,...(from?{from}:{}),...(to?{to}:{})});
 const list=useQuery({queryKey:['super-admin','oversight',view,params.toString()],queryFn:({signal})=>api.get<Result>(base+view+'?'+params,{signal,cache:'no-store'}),gcTime:0,refetchInterval:15000,retry:1});
 const rows=list.data?.items??[];const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))].filter(x=>x!=='_id');
 const error=(e:unknown)=>toast.error(e instanceof Error?e.message:'Action failed');
 async function reconcile(id:string){
 try{const path=base+'reconcile/'+id;const result=await api.post<{from:string;to?:string;result:string;at?:string}>(path,{});
 if(result.result!=='dry-run')return toast.info(result.from+' · '+result.result);
 const approval=prompt('Receipt evidence '+result.at+' · '+result.from+' → '+result.to+'. Enter the approval reference to apply this correction.');
 if(!approval||!confirm('Apply this verified receipt correction?'))return;
 const applied=await api.post<{result:string}>(path,{approval,apply:true});toast.info(applied.result);await list.refetch();
 }catch(e){error(e)}
 }
 async function receiver(e:React.FormEvent<HTMLFormElement>){
 e.preventDefault();if(!desk||!confirm('Replace the authorized receiver for '+desk.name+'?'))return;
 const d=Object.fromEntries(new FormData(e.currentTarget));const {reason,...fields}=d;
 try{await api.post(base+'receivers/'+desk._id,{receiver:{...fields,active:!!d.active},reason});select(undefined);toast.success('Receiver updated');await list.refetch()}catch(e){error(e)}
 }
 return <div className="studio"><header className="tools"><h1>{{monitor:'Lifecycle and exceptions',delivery:'SMS and OTP activity',ledger:'Financial ledger'}[section]}</h1><button className="ml-auto" onClick={()=>void list.refetch()}><RefreshCw size={15}/> Refresh</button></header>
 <div className="tools">{options.map(x=><button key={x} aria-pressed={view===x} className="capitalize" onClick={()=>{change(x);set(1);search('');filter('');alert('');select(undefined)}}>{x}</button>)}</div>
 <section className="panel"><div className="tools">{['Today','Yesterday','7 days','30 days','Month','Financial year','All'].map(k=><button key={k} onClick={()=>{const range=period(k);start(k==='All'?'':range[0]);end(k==='All'?'':range[1]);set(1)}}>{k}</button>)}</div>
 <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
 <label>Created from · IST<input type="date" value={from} onChange={e=>{start(e.target.value);set(1)}}/></label>
 <label>Through<input type="date" value={to} onChange={e=>{end(e.target.value);set(1)}}/></label>
 <label>Find by {({receivers:'lab name',rules:'rule name',payouts:'period',earnings:'agent ID',settlements:'lab name'} as Record<string,string>)[view]??'booking number'}<input value={q} onChange={e=>{search(e.target.value);set(1)}}/></label>
 <label>Sort<select value={order} onChange={e=>{sort(e.target.value);set(1)}}><option value="desc">Newest first</option><option value="asc">Oldest first</option></select></label></div>
 {alerts[view]&&<div className="tools"><button onClick={()=>{alert('');filter('');set(1)}}>Clear filters</button>{Object.entries(alerts[view]!).map(([k,v])=><button key={k} aria-pressed={issue===k} onClick={()=>{alert(k);filter('');set(1)}}>{v}</button>)}</div>}
 {view==='receivers'&&<p>Receiver configuration applies to the selected laboratory only. {list.data?.testMode?'A controlled test route is configured.':''}</p>}
 {view==='sms'&&<small>API accepted means the provider accepted a submission. Only delivered indicates a confirmed delivery receipt.</small>}</section>
 {desk&&<form className="panel grid gap-3 sm:grid-cols-2" onSubmit={receiver}><strong>{String(desk.name)}</strong>{['name','mobile','staffId','designation','reason'].map(x=><label key={x}>{label(x)}<input required name={x}/></label>)}<label>Active<input name="active" type="checkbox"/></label><div className="tools"><button type="button" onClick={()=>select(undefined)}>Cancel</button><button className="primary">Confirm receiver</button></div></form>}
 {list.isError?<p role="alert">Could not retrieve this view. Check your permissions and retry with Refresh.</p>:list.isLoading?<div className="h-32 animate-pulse rounded-xl bg-slate-200"/>:<>
 <Trend days={list.data?.trend??[]} select={day=>{start(day);end(day);set(1)}}/>
 <div className="tools">{Object.entries(list.data?.totals??{}).filter(([x])=>x!=='_id').map(([x,n])=><div key={x} className="rounded-xl border bg-white p-3 capitalize">{x} <strong>{x==='count'?n:money(n)}</strong></div>)}
 {list.data?.groups.map(g=>g._id&&view!=='receivers'?<button key={g._id} aria-pressed={status===g._id} onClick={()=>{filter(status===g._id?'':g._id);alert('');set(1)}}>{label(g._id)} · {g.count}</button>:null)}</div>
 <section className="panel">{!rows.length?'No matching records.':<div className="overflow-x-auto"><table><thead><tr>{keys.map(k=><th className="capitalize" key={k}>{label(k)}</th>)}<th/></tr></thead><tbody>{rows.map(r=><tr key={r._id}>{keys.map(k=><td key={k} data-label={label(k)}>{display(k,r[k])}</td>)}{['bookings','receivers'].includes(view)&&<td data-label="Action"><button className="font-bold underline" onClick={()=>view==='bookings'?void reconcile(r._id):select(r)}>{view==='bookings'?'Check evidence':'Configure'}</button></td>}</tr>)}</tbody></table></div>}
 <Pager page={page} total={list.data?.totals.count??0} size={25} set={set}/></section></>}</div>
}
