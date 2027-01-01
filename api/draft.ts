// Server only: the AI key never reaches the browser
export default async function handler(req:any,res:any){
  const key=process.env.ANTHROPIC_API_KEY
  if(req.method!=='POST')return res.json({configured:!!key})
  try{
    const token=String(req.headers.authorization??'').slice(7)
    const uid=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString()).user_id
    const base=`https://firestore.googleapis.com/v1/projects/${process.env.VITE_PROJECT_ID}/databases/(default)/documents/`
    // Firestore verifies the token; a bad or forged one fails here
    const get=async(path:string)=>{const r=await fetch(base+path,{headers:{authorization:'Bearer '+token}});if(!r.ok)throw 0;return (await r.json()).fields}
    const role=(await get('users/'+encodeURIComponent(uid))).role?.stringValue
    if(!['owner','sales','marketing'].includes(role)||!key)throw 0
    const f=await get('vehicles/'+encodeURIComponent(req.body.vehicleId))
    if(f.status?.stringValue!=='Available')throw 0
    const facts=['year','make','model','price','mileage','transmission','fuel','colour','engine','condition','location','features'].map(k=>`${k}: ${Object.values(f[k]??{})[0]??''}`).join('\n')
    const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'x-api-key':key,'anthropic-version':'2023-06-01','content-type':'application/json'},
      body:JSON.stringify({model:process.env.AI_MODEL||'claude-haiku-5-5',max_tokens:600,system:'Write one short social media caption with hashtags for Westcoast Automobile, Ghana. Prices are in GHS. Use only the facts given. Never invent discounts, financing, warranty or delivery.',messages:[{role:'user',content:facts}]})})
    const d:any=await r.json()
    const text=d.content?.find((c:any)=>c.type==='text')?.text
    if(!text)throw 0
    res.json({text})
  }catch{res.status(400).json({error:'Could not draft. Check your role, the vehicle status and the AI key.'})}
}
