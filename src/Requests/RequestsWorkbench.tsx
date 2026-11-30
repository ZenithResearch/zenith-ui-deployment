"use client";
import {useState} from "react";
import {ResourceCanvas} from "../YourHub/YourHub.tsx";
import {HubNavigationLink,type HubNavigate} from "../MainHub/HubNavigation.tsx";
import "./RequestsWorkbench.css";
export type RequestRow={id:string;state:string;receivedAt:string;sourceChanged?:boolean;source:{sender:string;roomId:string;uri:string;at:number};command:{payload:{summary:string;details:string}};objectVersion?:{objectId:string;objectRevision:number};status?:{request_state:string;request_version:number;checkedAt:string;case_id:string|null}};
export type IntakeReview={id:string;roomName:string;userId:string;deviceId:string;includeOwnMessages:boolean;expiresAt:number;permissions:string[];excluded:string[];authority:string;software:{reuse:boolean;source:string;destination:string;downloadBytes:number;requiredFreeBytes:number;archiveSha256?:string}};
export type RequestsModel={config:null|{enabled:boolean;roomName:string;userId:string;deviceId:string};health:null|{state:string;error?:string|null;checkedAt?:string};records:RequestRow[];hasMore?:boolean};
type Props={model:RequestsModel|null;setup?:boolean;busy:boolean;error:string;review:IntakeReview|null;accounts:{instanceId:string;userId:string;label:string}[];rooms:{roomId:string;name:string;encrypted:boolean}[];instanceId:string;roomId:string;includeOwn:boolean;selectedId:string|null;
 onAccount:(id:string)=>void;onRoom:(id:string)=>void;onIncludeOwn:(value:boolean)=>void;onSelect:(id:string)=>void;onReview:()=>void;onApply:()=>void;onDisable:()=>void;onCancelReview:()=>void;onRefresh:()=>void;onNavigate?:HubNavigate};
export function RequestsWorkbench(p:Props){
 const selected=p.model?.records.find(r=>r.id===p.selectedId);
 const [showDetails,setShowDetails]=useState(false);
 return <ResourceCanvas paused><main id="hub-main" className="zn-requests">
  <header><h1>{p.setup?"Request intake":"Requests"}</h1><HubNavigationLink href="/hub" onNavigate={p.onNavigate}>← Work</HubNavigationLink></header>
  <nav aria-label="Requests"><HubNavigationLink href={p.setup?"/hub/requests":"/settings/requests"} onNavigate={p.onNavigate}>{p.setup?"Open inbox":"Configure intake"}</HubNavigationLink><button type="button" disabled={p.busy} onClick={p.onRefresh}>Check now</button></nav>
  {p.error&&<p className="zn-requests__error" role="alert">{p.error}</p>}
  {!p.model?<p role="status">Reading requests…</p>:<>
   <p className="zn-requests__status" role="status">{p.model.config?.enabled?<>Receiving from <strong>{p.model.config.roomName}</strong> as {p.model.config.userId}.</>:p.model.config?"Intake is paused. Retained requests are still available.":"No intake room configured yet."}
    {p.model.config?.enabled&&p.model.health?.state==="attention"&&<> Intake paused: {p.model.health.error?.replaceAll("_"," ")}. No messages were skipped.</>}</p>
   {p.setup?<section className="zn-requests__panel">
    <h2>Matrix room → Service requests</h2>
    <p>Every new text message from other people in the selected room becomes a request. No automatic replies, acceptance, Case creation or execution. Runtime, Frank and Hermes are optional.</p>
    {p.model.config?.enabled?<><p>{p.model.config.roomName} · {p.model.config.userId} · device {p.model.config.deviceId}</p><button type="button" disabled={p.busy} onClick={p.onDisable}>Pause intake</button></>:<>
     {p.accounts.length===0?<p><HubNavigationLink href="/settings?component=matrix" onNavigate={p.onNavigate}>Connect and sign in to Matrix first →</HubNavigationLink></p>:<>
      <label>Matrix account<select value={p.instanceId} disabled={p.busy||!!p.review} onChange={e=>p.onAccount(e.target.value)}><option value="">Select an account</option>{p.accounts.map(a=><option key={a.instanceId} value={a.instanceId}>{a.userId} · {a.label}</option>)}</select></label>
      <label>Intake room<select value={p.roomId} disabled={p.busy||!!p.review||!p.instanceId} onChange={e=>p.onRoom(e.target.value)}><option value="">Select a joined room</option>{p.rooms.map(r=><option key={r.roomId} value={r.roomId}>{r.name}{r.encrypted?" · encrypted":""}</option>)}</select></label>
      <label className="zn-requests__checkbox"><input type="checkbox" checked={p.includeOwn} disabled={p.busy||!!p.review} onChange={e=>p.onIncludeOwn(e.target.checked)}/>Also receive messages from this account (for shared-account intake or testing)</label>
      <button type="button" disabled={p.busy||!!p.review||!p.roomId||!p.instanceId} onClick={p.onReview}>Review intake setup</button>
     </>}
    </>}
    {p.review&&<section className="zn-requests__review" aria-label="Review intake setup">
     <h3>Review before enabling</h3><p><strong>{p.review.roomName}</strong> · {p.review.userId}</p><p>{p.review.authority}</p>
     <ul>{p.review.permissions.map(v=><li key={v}>{v}</li>)}</ul><p>Excluded: {p.review.excluded.join("; ")}.</p>
     <dl><dt>Software</dt><dd>{p.review.software.reuse?"Reuse verified Service Management":"Install Service Management only"}</dd><dt>Source</dt><dd>{p.review.software.source}</dd><dt>Download</dt><dd>{(p.review.software.downloadBytes/1048576).toFixed(1)} MiB</dd><dt>Free space required</dt><dd>{(p.review.software.requiredFreeBytes/1048576).toFixed(0)} MiB</dd><dt>Destination</dt><dd>{p.review.software.destination}</dd></dl>
     <p>{p.model.config?"Resume at the retained cursor, including messages received while paused.":"Starts with new messages after enabling; existing history is excluded."} {p.review.includeOwnMessages?"Your own messages are included.":"Your own messages are excluded."}</p>
     <button type="button" onClick={p.onApply} disabled={p.busy||p.review.expiresAt<=Date.now()}>{p.busy?"Applying…":"Enable reviewed intake"}</button><button type="button" disabled={p.busy} onClick={p.onCancelReview}>Cancel review</button>
    </section>}
   </section>:<div className="zn-requests__inbox">
    <section className="zn-requests__panel" aria-label="Received requests">
     <h2>Received by this Hub</h2>
     {p.model.records.length===0?<><p>No requests received yet. Configure a dedicated Matrix room, then new text messages will appear here.</p><HubNavigationLink href="/settings/requests" onNavigate={p.onNavigate}>Set up intake →</HubNavigationLink></>:<ul className="zn-requests__list">{p.model.records.map(r=><li key={r.id}><button type="button" aria-pressed={r.id===p.selectedId} onClick={()=>p.onSelect(r.id)}><strong>{r.command.payload.summary}</strong><span>{r.source.sender} · {r.state==="received"?(r.status?.request_state||"Received"):"Admission pending"}</span><time dateTime={r.receivedAt}>{new Date(r.receivedAt).toLocaleString()}</time></button></li>)}</ul>}
     {p.model.hasMore&&<p>Showing the most recent 500 requests. Earlier receipts remain retained.</p>}
    </section>
    {selected&&<article className="zn-requests__panel" aria-label="Request details"><h2>{selected.command.payload.summary}</h2><p>{selected.state==="received"?"Received · intake":"Pending Service admission"} · {selected.source.sender}</p><pre>{selected.command.payload.details}</pre>
     {selected.sourceChanged&&<p role="status">The source message was edited or removed. This original received request remains unchanged.</p>}
     <HubNavigationLink href={selected.source.uri} target="_blank" rel="noreferrer">View source in Matrix ↗</HubNavigationLink>
     <p>Receiving a request does not accept it or create a Case.</p>{selected.status&&<p>Latest Service check: {selected.status.request_state} · version {selected.status.request_version} · {new Date(selected.status.checkedAt).toLocaleString()}{selected.status.case_id?" · Case "+selected.status.case_id:" · No Case"}</p>}
     <button type="button" aria-expanded={showDetails} onClick={()=>setShowDetails(!showDetails)}>Receipt details</button>{showDetails&&<p className="zn-requests__technical">{selected.id}<br/>{selected.objectVersion?<>Stored object revision {selected.objectVersion.objectRevision}<br/>{selected.objectVersion.objectId}</>:"Awaiting a durable Service receipt."}</p>}
    </article>}
   </div>}
  </>}
 </main></ResourceCanvas>;
}
