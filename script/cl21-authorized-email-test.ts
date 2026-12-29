import '../server/config/loadEnv';process.env.NODE_TEST_CONTEXT='cl21-authorized-delivery';
const {sendSubscriptionNoticeEmail}=await import('../server/services/emailService');const key='cl21-inbox-'+Date.now();
try{await sendSubscriptionNoticeEmail('sopdap@gmail.com','Authorized inbox acceptance test',new Date(Date.now()+7*86400000),7,key,true);console.log(JSON.stringify({authorizedTestSent:true,subjectPrefix:'CL21 ACCEPTANCE TEST',key,actualInboxVerificationPending:true}));}catch(e:any){console.error(JSON.stringify({authorizedTestSent:false,error:e.code||e.name}));process.exitCode=1;}
