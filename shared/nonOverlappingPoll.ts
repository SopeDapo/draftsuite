/** Admit one request at a time and discard late values after route cleanup. */
export function nonOverlappingPoll<T>(request:()=>Promise<T>,receive:(value:T)=>void) {
 let stopped=false,inFlight=false;
 return {
  async run(){
   if(stopped||inFlight)return;
   inFlight=true;
   try{const value=await request();if(!stopped)receive(value);}catch{/* A later interval can retry transient failures. */}
   finally{inFlight=false;}
  },
  stop(){stopped=true;}
 };
}
