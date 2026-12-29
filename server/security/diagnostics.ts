/** Restrict diagnostics to static messages and a small operational code allowlist. */
export function safeDiagnostic(value:unknown){const code=(value as any)?.code;return{code:['ECONNREFUSED','ETIMEDOUT','ENOENT','23505','23503','42501','55P03','57014'].includes(code)?code:'operation_failed'};}
export function redactDiagnostic(value:unknown,env:NodeJS.ProcessEnv=process.env):unknown{
 if(value instanceof Error)return safeDiagnostic(value);
 if(typeof value==='string'){let result=value;for(const [name,secret] of Object.entries(env))if(/SECRET|PASSWORD|PASS$|TOKEN|PRIVATE_KEY|ACCESS_KEY|DATABASE_URL/i.test(name)&&secret&&secret.length>=8)result=result.split(secret).join('[redacted]');return result.replace(/(postgres(?:ql)?:\/\/)[^\s]+/gi,'$1[redacted]');}
 if(value&&typeof value==='object')return '[structured diagnostic withheld]';return value;
}
export function installSafeDiagnostics(){for(const method of ['log','warn','error'] as const){const original=console[method].bind(console);console[method]=(...args:unknown[])=>original(...args.map(v=>redactDiagnostic(v)));}}
