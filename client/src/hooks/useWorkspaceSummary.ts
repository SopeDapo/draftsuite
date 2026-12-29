import { useQuery } from '@tanstack/react-query';
import { useAuth } from './useAuth';
export type WorkspaceSummary = {
 businessName:string;defaultCurrency:string;clientCount:number;businessConfigured:boolean;requestCount:number;billingCount:number;
 usage:{storageBytes:string;storageUnknown:boolean;storageLimit:number;billingCount:number;billingLimit:number|null;reminders:number;reminderLimit:number|null};
 plan:{tier:'free'|'pro';status:string;paidThrough:string|null};
 metrics:{outstandingRequests:number;overdueRequests:number;unpaidInvoices:number;overdueInvoices:number;outstandingByCurrency:Record<string,number>};
 attention:{id:string;type:string;title:string;detail:string;href:string}[];
 recentActivity:{id:string;eventName:string;entityType:string;occurredAt:string}[];
};
export function useWorkspaceSummary(){
 const {user}=useAuth();
 return useQuery<WorkspaceSummary>({queryKey:['workspace-summary',user?.id],enabled:!!user,staleTime:0,queryFn:async({signal})=>{
  const r=await fetch('/api/workspace/summary',{credentials:'include',signal});
  if(!r.ok)throw Error('Workspace summary unavailable');
  return r.json();
 }});
}
