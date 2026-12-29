import cron, {type ScheduledTask} from "node-cron";
import { and, inArray, isNotNull, lte, lt } from "drizzle-orm";
import { documentRequestItems, documentRequests } from "@shared/schema";
import { db } from "../db";
import { enqueueRequestJob } from "../jobs/outbox";
import { requestReminderKey } from "../jobs/domain";

let task:ScheduledTask|null=null;
export async function dispatchDocumentRequestReminders(){const now=new Date();const candidates=await db.select().from(documentRequests).where(and(inArray(documentRequests.status,["sent","in_progress"]),isNotNull(documentRequests.nextReminderAt),lte(documentRequests.nextReminderAt,now),lt(documentRequests.reminderCount,3)));for(const request of candidates){const items=await db.select().from(documentRequestItems).where(and(inArray(documentRequestItems.status,["missing"]),inArray(documentRequestItems.requestId,[request.id])));if(!items.some(i=>i.required))continue;await enqueueRequestJob(db as any,{accountId:request.accountId,type:"request.reminder_email",requestId:request.id,idempotencyKey:requestReminderKey(request.id,request.reminderCount+1),runAt:now});}}
export function startDocumentRequestReminderScheduler(){if(task)return;task=cron.schedule("*/15 * * * *",()=>void dispatchDocumentRequestReminders(),{timezone:"UTC"});setTimeout(()=>void dispatchDocumentRequestReminders(),12_000);}
