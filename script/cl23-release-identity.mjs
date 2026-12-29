// Local release ref only: preserve HEAD, working tree, user's index and frozen manifests.
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';import {parse} from 'dotenv';
const manifest=JSON.parse(fs.readFileSync('CLIENTDOCS_CL2_2_RELEASE_MANIFEST.json'));
const index=path.resolve('.logs/cl22-private/cl23-release.index');
if(fs.existsSync(index))throw Error('Existing temporary index requires review');
const env={...process.env,GIT_INDEX_FILE:index};const git=(args,input)=>execFileSync('git',args,{env,input,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim();
const before={head:git(['rev-parse','HEAD']),index:fs.existsSync('.git/index')?createHash('sha256').update(fs.readFileSync('.git/index')).digest('hex'):null};
const secrets=[];for(const p of ['.env','.env.production'])for(const[k,v]of Object.entries(parse(fs.readFileSync(p))))if(/SECRET|PASSWORD|PASS$|TOKEN|PRIVATE_KEY|ACCESS_KEY|DATABASE_URL/i.test(k)&&v.length>=12)secrets.push(v);
for(const x of manifest.source){const bytes=fs.readFileSync(x.path);if(createHash('sha256').update(bytes).digest('hex')!==x.sha256)throw Error('Approved source drift');if(secrets.some(v=>bytes.includes(Buffer.from(v))))throw Error('Configured secret in source; do not commit');}
git(['var','GIT_AUTHOR_IDENT']);git(['read-tree','--empty']);
const entries=[];for(const x of manifest.source){const blob=git(['hash-object','-w','--no-filters',x.path]);entries.push('100644 '+blob+'\t'+x.path+'\0');}git(['update-index','-z','--index-info'],entries.join(''));const tree=git(['write-tree']);
const message='ClientDocs CL2.2 deployed production source\n\nFrozen source: '+manifest.sourceDigest+'\nArchive: '+manifest.deployment.archiveSha256+'\nDeployed: '+manifest.deployment.deployedAt+'\nSource-only release snapshot; excludes environment files, private evidence and unrelated working-tree changes. No push or redeploy.\n';
const tag='clientdocs-cl2.2-prod-2026-12-01';let exists=false;try{git(['rev-parse','--verify','refs/tags/'+tag]);exists=true;}catch{}if(exists)throw Error('Release tag already exists; do not overwrite');
const commit=git(['commit-tree',tree,'-p',manifest.head],message);git(['tag','-a',tag,commit,'-F','-'],message);
if(git(['rev-parse','HEAD'])!==before.head||createHash('sha256').update(fs.readFileSync('.git/index')).digest('hex')!==before.index)throw Error('Unexpected HEAD/index drift');
const evidence={commit,tag,tree,sourceFiles:manifest.source.length,rawBytesMatchFrozenSource:true,secretValueScanPassed:true,headUnchanged:true,userIndexUnchanged:true,pushed:false,deployedAgain:false,historicalAncestorSecretsRemain:true};fs.writeFileSync('.logs/cl23/release-identity.json',JSON.stringify(evidence,null,2)+'\n');console.log(JSON.stringify(evidence));
