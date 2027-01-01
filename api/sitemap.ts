// Serves /sitemap.xml and /robots.txt
export default async function handler(req:any,res:any){
  const site='https://'+req.headers.host
  if(req.query.robots){res.setHeader('content-type','text/plain');return res.end(`User-agent: *\nDisallow: /admin\nSitemap: ${site}/sitemap.xml\n`)}
  const r=await fetch(`https://firestore.googleapis.com/v1/projects/${process.env.VITE_PROJECT_ID}/databases/(default)/documents:runQuery`,{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({structuredQuery:{from:[{collectionId:'vehicles'}],where:{fieldFilter:{field:{fieldPath:'status'},op:'EQUAL',value:{stringValue:'Available'}}}}})})
  if(!r.ok)return res.status(502).end('Sitemap unavailable')
  const rows:any[]=await r.json()
  const paths=['/','/sale','/rentals','/about','/contact',...rows.filter(x=>x.document).map(x=>'/vehicle/'+x.document.name.split('/').pop())]
  res.setHeader('content-type','application/xml')
  res.end(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(p=>`<url><loc>${site}${p}</loc></url>`).join('')}</urlset>`)
}
