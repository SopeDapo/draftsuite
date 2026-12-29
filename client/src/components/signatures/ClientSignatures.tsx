import { useEffect,useState } from 'react';
import { Link } from 'wouter';
import { signatureApi } from '@/lib/signatureApi';
export function ClientSignatures({clientId}:{clientId:string}) {
 const [rows,setRows]=useState<any[]>([]),[error,setError]=useState('');
 useEffect(()=>{signatureApi('/api/signatures?clientId='+encodeURIComponent(clientId)).then(setRows).catch(e=>setError(e.message));},[clientId]);
 return <section className="space-y-3"><h2 className="text-xl font-semibold">Signatures</h2><Link href={'/signatures/new?client='+clientId} className="underline">Request Signatures</Link>{error&&<p role="alert">{error}</p>}{rows.length?rows.map(r=><Link key={r.id} href={'/signatures/'+r.id} className="block border rounded p-3">{r.title} ? {r.status.replace('_',' ')}</Link>):<p className="text-muted-foreground">No signature requests yet.</p>}</section>;
}
