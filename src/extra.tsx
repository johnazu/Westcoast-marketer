import {useEffect,useState,FormEvent} from 'react'
import {collection,doc,writeBatch,updateDoc,serverTimestamp} from 'firebase/firestore'
import {auth,db} from './firebase'
import {useRows,Row} from './data'

const name=(v:Row)=>`${v.year||''} ${v.make} ${v.model}`
const day=(t:any)=>t?.toDate().toLocaleDateString('en-CA')??''
const log=(b:ReturnType<typeof writeBatch>,action:string)=>b.set(doc(collection(db,'activity_logs')),{action,actor:auth.currentUser!.uid,at:serverTimestamp()})

export function Extra({tab,role,vehicles,leads}:{tab:string;role:string;vehicles:Row[];leads:Row[]}){
  const owner=role==='owner'
  const approvals=useRows('approvals',tab==='Approvals'),sales=useRows('sales',tab==='Reports'),logs=useRows('activity_logs',tab==='Reports')
  const [msg,setMsg]=useState(''),[text,setText]=useState(''),[vid,setVid]=useState(''),[month,setMonth]=useState(new Date().toLocaleDateString('en-CA').slice(0,7)),[ai,setAi]=useState(false)
  const v=vehicles.find(x=>x.id===vid)
  useEffect(()=>{fetch('/api/draft').then(r=>r.json()).then(d=>setAi(d.configured)).catch(()=>{})},[])
  const run=async(f:()=>Promise<unknown>,ok:string)=>{setMsg('Working…');try{await f();setMsg(ok)}catch(e){setMsg((e as Error).message)}}

  const submit=(type:'post'|'price')=>run(async()=>{
    if(!v||!text.trim())throw new Error('Choose a vehicle and enter the text or new price.')
    const price=Number(text)
    if(type==='price'&&!(price>0))throw new Error('Enter the new price as a number.')
    const b=writeBatch(db)
    b.set(doc(collection(db,'approvals')),{type,vehicleId:v.id,title:name(v),text,status:'Pending',createdBy:auth.currentUser!.uid,createdAt:serverTimestamp()})
    log(b,`Requested ${type} approval: ${name(v)}`);await b.commit();setText('')
  },'Sent for approval.')

  const draft=()=>run(async()=>{
    const r=await fetch('/api/draft',{method:'POST',headers:{authorization:'Bearer '+await auth.currentUser!.getIdToken(),'content-type':'application/json'},body:JSON.stringify({vehicleId:vid})})
    const d=await r.json();if(!r.ok)throw new Error(d.error);setText(d.text)
  },'Draft ready. Check every detail before sending.')

  const decide=(a:Row,status:'Approved'|'Rejected')=>run(async()=>{
    const car=vehicles.find(x=>x.id===a.vehicleId)
    if(status==='Approved'&&a.type==='post'&&car?.status!=='Available')throw new Error('This vehicle is no longer available. Reject the post.')
    const b=writeBatch(db)
    b.update(doc(db,'approvals',a.id),{status,decidedBy:auth.currentUser!.uid,decidedAt:serverTimestamp()})
    if(status==='Approved'&&a.type==='price')b.update(doc(db,'vehicles',a.vehicleId),{price:Number(a.text)})
    log(b,`${status} ${a.type}: ${a.title}`);await b.commit()
  },status+'.')

  const sell=(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();const amount=Number(new FormData(e.currentTarget).get('amount'))
    if(!v||!(amount>0)||!confirm(`Confirm payment received and ${name(v)} sold for GHS ${amount}?`))return
    run(async()=>{const b=writeBatch(db)
      b.set(doc(db,'sales',v.id),{title:name(v),amount,createdAt:serverTimestamp()})
      b.update(doc(db,'vehicles',v.id),{status:'Sold'})
      log(b,`Confirmed sale: ${name(v)}, GHS ${amount}`);await b.commit();setVid('')},'Sale recorded.')
  }
  const picker=<select className="in" value={vid} onChange={e=>setVid(e.target.value)}><option value="">Choose a vehicle</option>{vehicles.filter(x=>x.status==='Available').map(x=><option key={x.id} value={x.id}>{name(x)}</option>)}</select>
  const err=approvals.error||sales.error||logs.error

  if(tab==='Settings')return <ul>{[['AI drafting',ai?'Key set, not tested':'Not Connected'],...['WhatsApp Cloud API','Facebook','Instagram','TikTok','Email'].map(n=>[n,'Not Connected'])].map(([n,s])=><li key={n} className="border-b py-3 flex justify-between"><b>{n}</b>{s}</li>)}</ul>

  const inMonth=(r:Row)=>day(r.createdAt).startsWith(month)
  const sold=sales.rows.filter(inMonth),fresh=leads.filter(inMonth)
  const sources=fresh.reduce((o,l)=>({...o,[l.source]:(o[l.source]??0)+1}),{} as Record<string,number>)
  return <div className="grid gap-3">
    <p role="status">{err||msg}</p>
    {tab==='Approvals'?<>
      {picker}
      <textarea className="in" rows={5} value={text} onChange={e=>setText(e.target.value)} placeholder="Post text, or the new price in GHS"/>
      <div className="flex flex-wrap gap-2">
        <button className="btn" disabled={!ai||!vid} onClick={draft}>Draft post with AI</button>
        <button className="btn" onClick={()=>submit('post')}>Send post</button>
        <button className="btn" onClick={()=>submit('price')}>Request price change</button>
      </div>
      {[...approvals.rows].sort((a,b)=>(b.createdAt?.seconds??0)-(a.createdAt?.seconds??0)).map(a=><article key={a.id} className="border-b py-3">
        <b>{a.title}</b>, {a.type}, {a.status}<p className="whitespace-pre-wrap">{a.text}</p>
        {owner&&a.status==='Pending'&&<div className="flex gap-4"><button className="btn" onClick={()=>decide(a,'Approved')}>Approve</button><button onClick={()=>decide(a,'Rejected')}>Reject</button></div>}
        {a.type==='post'&&a.status==='Approved'&&(vehicles.find(x=>x.id===a.vehicleId)?.status==='Available'?<div className="flex gap-4">
          <button onClick={()=>run(()=>navigator.clipboard.writeText(a.text),'Copied. Paste it into the app you are posting to.')}>Copy text</button>
          {(owner||role==='marketing')&&<button onClick={()=>run(()=>updateDoc(doc(db,'approvals',a.id),{status:'Published'}),'Marked as published.')}>Mark published</button>}
        </div>:<p>Stopped: vehicle no longer available.</p>)}
      </article>)}
    </>:<>
      <input type="month" className="in" value={month} onChange={e=>setMonth(e.target.value)}/>
      <p><b>Confirmed sales:</b> {sold.length}, GHS {sold.reduce((s,r)=>s+r.amount,0).toLocaleString()}</p>
      <p><b>New leads:</b> {fresh.length}. <b>Won:</b> {fresh.filter(l=>l.stage==='Won').length}</p>
      {Object.entries(sources).map(([s,n])=><p key={s}>{s}: {n}</p>)}
      <form onSubmit={sell} className="grid gap-2"><h2 className="text-2xl">Record a confirmed sale</h2>{picker}<input name="amount" type="number" min="1" className="in" placeholder="Amount received (GHS)" required/><button className="btn">Confirm sale</button></form>
      <h2 className="text-2xl">Activity</h2>
      {[...logs.rows].sort((a,b)=>(b.at?.seconds??0)-(a.at?.seconds??0)).slice(0,30).map(l=><p key={l.id} className="text-sm">{day(l.at)} {l.action}</p>)}
    </>}
  </div>
}
