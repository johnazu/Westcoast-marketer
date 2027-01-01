import {useEffect,useState,FormEvent} from 'react'
import {collection,onSnapshot,query,where,doc,getDoc,setDoc,serverTimestamp} from 'firebase/firestore'
import {ref,uploadBytes,getDownloadURL} from 'firebase/storage'
import {db,storage} from './firebase'

export type Row=Record<string,any>&{id:string}
export const STATUS=['Available','Reserved','Rented','Sold','Unavailable']
export const STAGES=['New','Contacted','Qualified','Viewing Scheduled','Negotiation','Won','Lost']
export type Field=[key:string,label:string,type?:string|string[]]
export const VEHICLE:Field[]=[['make','Make'],['model','Model'],['year','Year','number'],['registration','Registration number'],['mileage','Mileage (km)','number'],['condition','Condition'],['transmission','Transmission',['Automatic','Manual']],['fuel','Fuel type',['Petrol','Diesel','Hybrid','Electric']],['colour','Colour'],['engine','Engine capacity'],['price','Price (GHS)','number'],['rentalRate','Rental per day (GHS)','number'],['location','Location'],['description','Description'],['features','Features'],['status','Availability',STATUS]]
export const LEAD:Field[]=[['name','Name'],['phone','Phone','tel'],['email','Email','email'],['location','Location'],['vehicle','Preferred vehicle'],['budget','Budget (GHS)','number'],['source','Source',['Walk-in','WhatsApp','Website','Facebook','Instagram','TikTok','Referral']],['timeline','Purchase timeline'],['assigned','Salesperson'],['consent','Consent to follow up',['No','Yes','Opted out']],['stage','Stage',STAGES],['followUp','Follow-up date','date'],['notes','Notes']]

export function useRows(name:string,enabled=true,publicOnly=false){
  const [rows,set]=useState<Row[]>([]),[error,setError]=useState('')
  useEffect(()=>{
    if(!enabled)return
    const c=collection(db,name)
    return onSnapshot(publicOnly?query(c,where('status','==','Available')):c,
      s=>set(s.docs.map(d=>({...d.data(),id:d.id}))),e=>setError(e.message))
  },[name,enabled,publicOnly])
  return {rows,error}
}

export function Editor({name,fields,row,done}:{name:'vehicles'|'leads';fields:Field[];row:Partial<Row>;done:()=>void}){
  const [error,setError]=useState(''),[busy,setBusy]=useState(false)
  async function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setError('')
    try{
      const f=new FormData(e.currentTarget),data:Record<string,any>={}
      for(const [k,,t] of fields){const v=String(f.get(k)??'').trim();data[k]=t==='number'?Number(v):v}
      if(data.status==='Sold'&&row.status!=='Sold'&&!confirm('Confirm this vehicle is sold?'))return
      // Lead ID is the phone number, which blocks duplicates
      let id=row.id
      if(!id&&name==='leads'){
        id=data.phone.replace(/\D/g,'').replace(/^0/,'233')
        if((await getDoc(doc(db,name,id!))).exists())throw new Error('A lead with this phone number already exists.')
      }
      const target=id?doc(db,name,id):doc(collection(db,name))
      if(name==='vehicles'){
        const photos:string[]=[...(row.photos??[])]
        for(const file of f.getAll('photos') as File[]){
          if(!file.size)continue
          const r=ref(storage,`vehicles/${target.id}/${crypto.randomUUID()}`)
          await uploadBytes(r,file);photos.push(await getDownloadURL(r))
        }
        data.photos=photos
      }
      await setDoc(target,{...data,updatedAt:serverTimestamp(),...(row.id?{}:{createdAt:serverTimestamp()})},{merge:true})
      done()
    }catch(x){setError((x as Error).message)}finally{setBusy(false)}
  }
  return <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
    {fields.map(([k,label,t])=><label key={k} className="text-sm">{label}
      {Array.isArray(t)?<select name={k} className="in" defaultValue={row[k]??t[0]}>{t.map(o=><option key={o}>{o}</option>)}</select>
      :<input name={k} type={t??'text'} min={t==='number'?0:undefined} required={['make','model','name','phone','price'].includes(k)} defaultValue={row[k]??''} className="in"/>}</label>)}
    {name==='vehicles'&&<label className="text-sm">Add photos<input name="photos" type="file" accept="image/*" multiple className="in"/></label>}
    {error&&<p role="alert" className="text-red-700 sm:col-span-2">{error}</p>}
    <button className="btn" disabled={busy}>{busy?'Saving…':'Save'}</button>
    <button type="button" onClick={done}>Cancel</button>
  </form>
}
