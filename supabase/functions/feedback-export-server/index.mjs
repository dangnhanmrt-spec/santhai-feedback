// This function has a single fixed destination. Never forward user-controlled URLs or headers.
export async function snapshot(request,env,send=fetch,expected='0d559e4eae4adf7cbcf96a0fbd77bc5c2f4b7df8b8cc44b34a24ab2e6d394ccd') {
 const denied=(status)=>new Response(null,{status,headers:{'Cache-Control':'no-store'}});
 if(request.method!=='POST')return denied(405);
 const caller=request.headers.get('x-export-key')||'';
 if(!/^[a-f0-9]{64}$/.test(caller))return denied(403);
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(caller)));
 const hex=Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
 if(hex!==expected)return denied(403);
 try{
  const {p_token}=await request.json();
  if(typeof p_token!=='string'||!p_token||p_token.length>4096)return denied(400);
  const key=env.get('SUPABASE_SERVICE_ROLE_KEY');
  if(!key)return denied(503);
  const reply=await send('https://stxymyjwxdtfxkvmsgmz.supabase.co/rest/v1/rpc/feedback_backup_snapshot_extended',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(60000),
    headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify({p_token})
  });
  if(!reply.ok)return denied(502);
  return new Response(reply.body,{headers:{'Content-Type':'application/json','Cache-Control':'private, no-store'}});
 }catch{return denied(502)}
}
