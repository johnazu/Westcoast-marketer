import {useState,FormEvent} from 'react'
import {collection,doc,writeBatch,serverTimestamp} from 'firebase/firestore'
import {auth,db} from './firebase'
import {useRows,Row} from './data'

export function Followups({leads}:{leads:Row[]}){
  const today=new Date().toLocaleDateString('en-CA')
  const due=leads.filter(l=>l.consent==='Yes'&&l.followUp&&l.followUp<=today&&!['Won','Lost'].includes(l.stage)).sort((a,b)=>a.followUp.localeCompare(b.followUp))
  const [text,setText]=useState<Record<string,string>>({})
  return <div>{!due.length&&<p>No follow-ups due. Only leads who consented appear here.</p>}
    {due.map(l=>{const m=text[l.id]??`Hello ${l.name}, this is Westcoast Automobile. Are you still interested in ${l.vehicle||'a vehicle'}? Reply STOP to opt out.`
      return <article key={l.id} className="border-b py-3 grid gap-2"><b>{l.name}, due {l.followUp}</b>
        <textarea className="in" rows={3} value={m} onChange={e=>setText({...text,[l.id]:e.target.value})}/>
        <a className="btn" target="_blank" rel="noreferrer" href={`https://wa.me/${l.id}?text=${encodeURIComponent(m)}`}>Open in WhatsApp</a></article>})}
  </div>
}

export function Rentals({vehicles}:{vehicles:Row[]}){
  const rentals=useRows('rentals'),[msg,setMsg]=useState('')
  const free=vehicles.filter(v=>v.status==='Available'&&v.rentalRate>0)
  async function commit(b:ReturnType<typeof writeBatch>,action:string){
    b.set(doc(collection(db,'activity_logs')),{action,actor:auth.currentUser!.uid,at:serverTimestamp()})
    try{await b.commit();setMsg(action)}catch(e){setMsg((e as Error).message)}
  }
  function start(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const form=e.currentTarget,f=Object.fromEntries(new FormData(form)) as Record<string,string>
    const v=free.find(x=>x.id===f.vehicleId)
    if(!v||f.end<f.start)return setMsg('Choose a vehicle and check the dates.')
    const b=writeBatch(db),title=`${v.make} ${v.model} ${v.registration||''}`
    b.set(doc(collection(db,'rentals')),{...f,title,returned:false,createdAt:serverTimestamp()})
    b.update(doc(db,'vehicles',v.id),{status:'Rented'})
    commit(b,'Rental started: '+title).then(()=>form.reset())
  }
  function back(r:Row){
    if(!confirm(`Confirm ${r.title} has been returned?`))return
    const b=writeBatch(db);b.update(doc(db,'rentals',r.id),{returned:true})
    if(vehicles.find(v=>v.id===r.vehicleId)?.status==='Rented')b.update(doc(db,'vehicles',r.vehicleId),{status:'Available'})
    commit(b,'Rental returned: '+r.title)
  }
  return <div className="grid gap-3"><p role="status">{rentals.error||msg}</p>
    <form onSubmit={start} className="grid gap-2">
      <select name="vehicleId" className="in" required><option value="">Choose a vehicle</option>{free.map(v=><option key={v.id} value={v.id}>{v.make} {v.model} {v.registration}</option>)}</select>
      <input name="customer" className="in" placeholder="Customer name" required/><input name="phone" type="tel" className="in" placeholder="Phone" required/>
      <label>Start<input name="start" type="date" className="in" required/></label><label>Return date<input name="end" type="date" className="in" required/></label>
      <button className="btn">Start rental</button></form>
    {rentals.rows.filter(r=>!r.returned).map(r=><div key={r.id} className="border-b py-3 flex justify-between gap-3"><span><b>{r.title}</b><br/>{r.customer}, {r.phone}, due {r.end}</span><button onClick={()=>back(r)}>Mark returned</button></div>)}
  </div>
}
