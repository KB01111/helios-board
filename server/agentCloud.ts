import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { closeSync, existsSync, fsyncSync, lstatSync, openSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { z } from 'zod';
import { parseAllowedRepos } from './githubAdapter';

const states = ['queued', 'allocating', 'running', 'awaiting_approval', 'completed', 'failed', 'cancelled', 'blocked'] as const;
const agents = ['codex', 'claude-code', 'opencode'] as const;
const id = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
// Validate literal Git branch names without expanding checkout shorthand.
const branch = z.string().min(1).max(255).refine(value =>
  value !== 'HEAD' && !value.startsWith('-') &&
  !value.includes('..') && !value.includes('@{') && !value.endsWith('.') &&
  ![...value].some(char => char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127 || '~^:?*[\\'.includes(char)) &&
  value.split('/').every(part => part && !part.startsWith('.') && !part.endsWith('.lock')),
);
const inputSchema = z.object({ workItemId: id, repoFullName: z.string().regex(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/).max(200), baseBranch: branch, title: z.string().min(1).max(300), objective: z.string().max(8000), description: z.string().max(12000), acceptanceCriteria: z.array(z.string().max(1000)).max(30) }).strict();
const jobSchema = inputSchema.extend({
  id, state: z.enum(states), provider: z.literal('upstash'), agentKind: z.enum(agents), workspaceId: id.optional(), turnId: id.optional(), allocationStartedAt: z.string().datetime().optional(), turnIntent: z.boolean().optional(), turnAttempts: z.number().int().min(0).optional(), cleanupAttempts: z.number().int().min(0).optional(), cleanup: z.enum(['completed', 'failed', 'cancelled']).optional(), message: z.string(), createdAt: z.string().datetime(), updatedAt: z.string().datetime(),
});
type Job = z.infer<typeof jobSchema>;
const stateSchema = z.object({ version: z.literal(1), binding: z.string(), jobs: z.array(jobSchema).max(10000) });
type State = z.infer<typeof stateSchema>;
const workspaceSchema = z.object({ id, provider: z.string(), agentKind: z.string(), state: z.enum(['creating','waking','running','pausing','paused','snapshotting','destroying','destroyed','error']), labels: z.record(z.string()) });
const turnSchema = z.object({ id, workspaceId: id, status: z.enum(['queued','waking','running','awaiting_approval','completed','failed','cancelled']), idempotencyKey: z.string().nullable() });
const readySchema = z.object({ ok: z.boolean(), db: z.boolean(), authConfigured: z.boolean(), defaultProvider: z.string(), defaultProviderConfigured: z.boolean(), providers: z.array(z.string()) });
const terminal = (job: Job) => ['completed','failed','cancelled'].includes(job.state);
const response = (res: ServerResponse, status: number, body: unknown) => { res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}); res.end(JSON.stringify(body)); };
const digest = (s: string) => createHash('sha256').update(s).digest();
const now = () => new Date().toISOString();
function isWithin(parent: string, pathname: string): boolean { const rel = relative(parent, pathname); return rel === '' || (!rel.startsWith('../') && rel !== '..' && !isAbsolute(rel)); }
function publicJob(job: Job) {
  const { id, workItemId, repoFullName, state, provider, agentKind, workspaceId, turnId, message, createdAt, updatedAt } = job;
  return { id, workItemId, repoFullName, state, provider, agentKind, workspaceId, turnId, message, createdAt, updatedAt };
}
async function readJson(req: IncomingMessage) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')) throw new Error('Expected JSON');
  let length = 0; const chunks: Buffer[] = [];
  for await (const chunk of req) { const data = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk); length += data.length; if (length > 65536) throw new Error('Oversized body'); chunks.push(data); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
}

export function createAgentCloudDispatcher(env: NodeJS.ProcessEnv = process.env, options: { pollIntervalMs?: number; verifyBaseBranch?: (repo: string, branch: string) => Promise<boolean> } = {}) {
  const enabled = env.HELIOS_AGENT_CLOUD_ENABLED === 'true';
  const allowed = new Set(parseAllowedRepos(env.HELIOS_ALLOWED_REPOS));
  const kind = z.enum(agents).safeParse(env.HELIOS_AGENT_CLOUD_AGENT_KIND ?? 'codex');
  const agentKind = kind.success ? kind.data : 'codex';
  const auth = env.HELIOS_API_AUTH_TOKEN?.trim();
  const cloudToken = env.HELIOS_AGENT_CLOUD_TOKEN?.trim();
  const budget = z.coerce.number().int().min(1).max(100).safeParse(env.HELIOS_AGENT_CLOUD_MAX_JOBS_PER_MONTH ?? '3');
  let origin = ''; let file = ''; let storageError = false; let running = false; let tickInFlight = false;
  let availability: 'available'|'busy'|'unavailable' = 'unavailable';
  let closed = false; let lockOwned = false;
  let statusMessage = 'Agent Cloud is not configured for free-only dispatch.';
  const envVarNames = [agentKind === 'codex' ? 'OPENAI_API_KEY' : agentKind === 'claude-code' ? 'ANTHROPIC_API_KEY' : 'OPENROUTER_API_KEY', 'GITHUB_TOKEN'];
  try {
    const url = new URL(env.HELIOS_AGENT_CLOUD_URL ?? '');
    const loopback = env.NODE_ENV === 'test' && env.HELIOS_AGENT_CLOUD_ALLOW_HTTP_LOOPBACK === 'true' && ['127.0.0.1','[::1]','localhost'].includes(url.hostname);
    if (!url.username && !url.password && url.pathname === '/' && !url.search && !url.hash && (url.protocol === 'https:' || loopback && url.protocol === 'http:')) origin = url.origin;
    const raw = env.HELIOS_AGENT_CLOUD_STATE_FILE ?? '';
    if (isAbsolute(raw)) {
      const folder = realpathSync(dirname(raw));
      const candidate = resolve(folder, raw.split('/').at(-1) ?? '');
      if ((lstatSync(folder).mode & 0o022) === 0 && !isWithin(realpathSync(process.cwd()), candidate) && (!existsSync(candidate) || lstatSync(candidate).isFile() && !lstatSync(candidate).isSymbolicLink() && (lstatSync(candidate).mode & 0o077) === 0)) file = candidate;
    }
  } catch { /* missing/invalid config is fail-closed */ }
  const configured = Boolean(origin && file && cloudToken && auth && cloudToken !== auth && allowed.size && kind.success && budget.success);
  const permitted = configured && enabled && env.HELIOS_AGENT_CLOUD_FREE_ONLY === 'true';
  const binding = digest(JSON.stringify([origin, agentKind, [...allowed].sort(), digest(cloudToken ?? '').toString('hex')])).toString('hex');
  let state: State = { version: 1, binding, jobs: [] };
  const lockFile = file + '.lock';
  function releaseLock() {
    if (!lockOwned) return;
    try { unlinkSync(lockFile); lockOwned=false; } catch { /* leave lock fail-closed for operator reconciliation */ }
  }
  if (permitted) {
    try {
      const lock = openSync(lockFile, 'wx', 0o600); lockOwned=true;
      try { writeFileSync(lock, 'One Agent Cloud dispatcher; stale lock requires operator reconciliation.\n'); fsyncSync(lock); } finally { closeSync(lock); }
    } catch { storageError=true; statusMessage='Queue already locked or lock failed. Operator reconciliation required.'; }
  }
  if (configured && !storageError && existsSync(file)) {
    try { state = stateSchema.parse(JSON.parse(readFileSync(file, 'utf8'))); if (state.binding !== binding) throw new Error('State binding changed'); }
    catch { storageError = true; statusMessage = 'Queue file is invalid or belongs to another configuration. Operator reconciliation required.'; }
  }
  function persist(next: State) {
    if (storageError || !lockOwned) throw new Error('Queue storage blocked');
    const temp = `${file}.${randomUUID()}.tmp`;
    try {
      const fd = openSync(temp, 'wx', 0o600);
      try { writeFileSync(fd, JSON.stringify(next)); fsyncSync(fd); } finally { closeSync(fd); }
      renameSync(temp, file);
      const directory = openSync(dirname(file), 'r');
      try { fsyncSync(directory); } finally { closeSync(directory); }
      state = next;
    } catch { storageError = true; statusMessage = 'Queue storage failed. Operator reconciliation required.'; availability = 'unavailable'; try { unlinkSync(temp); } catch { /* already renamed */ } throw new Error('Queue storage failed'); }
  }
  function update(job: Job, patch: Partial<Job>): Job {
    const revised = { ...job, ...patch, updatedAt: now() };
    persist({ ...state, jobs: state.jobs.map(j => j.id === job.id ? revised : j) });
    return revised;
  }
  async function cloud<T>(path: string, schema: z.ZodType<T>, method = 'GET', body?: unknown): Promise<T> {
    const result = await fetch(origin + path, { method, redirect: 'error', signal: AbortSignal.timeout(20000), headers: { Authorization: `Bearer ${cloudToken}`, Accept: 'application/json', ...(body !== undefined ? {'Content-Type':'application/json'} : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!result.ok || !result.body) { await result.body?.cancel(); throw new Error('Cloud request not confirmed'); }
    const reader = result.body.getReader(); let total = 0; const chunks: Uint8Array[] = [];
    try { for (;;) { const r = await reader.read(); if (r.done) break; total += r.value.length; if (total > 2_000_000) throw new Error('Cloud response too large'); chunks.push(r.value); } }
    finally { await reader.cancel().catch(() => undefined); }
    return schema.parse(JSON.parse(Buffer.concat(chunks).toString('utf8')));
  }
  async function workspaces() { return (await cloud('/v1/workspaces?ownerId=me', z.object({workspaces:z.array(workspaceSchema)}))).workspaces; }
  function owned(job: Job, ws: z.infer<typeof workspaceSchema>) { return ws.provider === 'upstash' && ws.agentKind === job.agentKind && ws.labels.heliosBoardJobId === job.id; }
  const workspacePath = (ws: string) => `/v1/workspaces/${encodeURIComponent(ws)}`;
  async function reconcile(job: Job) {
    let wsId = job.workspaceId;
    if (!wsId) {
      const matches = (await workspaces()).filter(w => w.labels.heliosBoardJobId === job.id);
      const match = matches[0];
      if (matches.length !== 1 || !match || !owned(job,match)) { if (job.state !== 'blocked') update(job,{state:'blocked',message:'Allocation unconfirmed; automatic retry disabled. Reconciliation required.'}); return; }
      wsId = match.id;
      job = update(job,{workspaceId:wsId,state:'allocating',message:'Existing allocation recovered.'});
    }
    const path = workspacePath(wsId);
    const { workspace: ws } = await cloud(path,z.object({workspace:workspaceSchema}));
    if (!owned(job,ws) || ws.id !== wsId) { update(job,{state:'blocked',message:'Workspace identity mismatch. Operator reconciliation required.'});return; }
    if (job.cleanup) {
      if (ws.state !== 'paused') {
        if (ws.state === 'destroyed') { update(job,{state:job.cleanup,message:`Cloud turn ${job.cleanup}; sandbox verified destroyed in Agent Cloud. Unpushed work may be unavailable. Independent PR verification required.`});return; }
        if (ws.state === 'error') { update(job,{state:'blocked',message:'Sandbox unavailable; operator reconciliation required.'});return; }
        if (!running || ws.state !== 'running') return;
        if ((job.cleanupAttempts ?? 0) >= 3) { if(job.state !== 'blocked') update(job,{state:'blocked',message:'Sandbox pause unresolved after three attempts; manual reconciliation required.'});return; }
        job=update(job,{cleanupAttempts:(job.cleanupAttempts ?? 0)+1});
        const paused = await cloud(path+'/pause',z.object({workspace:workspaceSchema}),'POST');
        if (paused.workspace.id !== wsId || !owned(job,paused.workspace) || paused.workspace.state !== 'paused') throw new Error('Pause not confirmed');
      }
      update(job,{state:job.cleanup,message:`Cloud turn ${job.cleanup}; sandbox paused to preserve work. Inspect output/PR and manually delete in Cloud when safe. Independent PR verification required.`});return;
    }
    if (ws.state === 'error' || (!job.turnId && (ws.state === 'destroyed' || ws.state === 'destroying'))) { if(job.state !== 'blocked') update(job,{state:'blocked',message:'Workspace unavailable; operator reconciliation required.'});return; }
    if (!job.turnId) {
      if (job.turnIntent) {
        const turns = (await cloud(path+'/turns',z.object({turns:z.array(turnSchema)}))).turns.filter(t=>t.workspaceId===wsId && t.idempotencyKey===job.id);
        if (turns.length > 1) { update(job,{state:'blocked',message:'Multiple matching turns; operator reconciliation required.'});return; }
        const recoveredTurn = turns[0];
        if (turns.length === 1 && recoveredTurn) job=update(job,{turnId:recoveredTurn.id,state:'running',message:'Existing turn recovered.'});
      }
      if (running && !job.turnId && ['running','paused'].includes(ws.state)) {
        if ((job.turnAttempts ?? 0)>=3) { if(job.state !== 'blocked') update(job,{state:'blocked',message:'Turn submission unconfirmed after three attempts; manual reconciliation required.'});return; }
        job=update(job,{turnIntent:true,turnAttempts:(job.turnAttempts ?? 0)+1,message:'Submitting durable coding turn.'});
        // Same immutable prompt/key on one verified workspace; Cloud deduplicates per workspace.
        const prompt = `Work only on repository ${job.repoFullName}, base branch ${job.baseBranch}. Inspect repository instructions. Implement the authorized task on a new feature branch, run relevant tests, commit changes, push feature branch and open a PR if credentials allow. Never merge, push directly to the base branch, deploy or publish. Report actual tests, PR URL, and blockers.\n\nTask: ${job.title}\nObjective: ${job.objective}\nDescription: ${job.description}\nAcceptance criteria:\n${job.acceptanceCriteria.map(c=>'- '+c).join('\n')}`;
        const {turn} = await cloud(path+'/turns',z.object({turn:turnSchema}),'POST',{prompt,agentKind:job.agentKind,idempotencyKey:job.id,notifyOnComplete:true,metadata:{heliosBoardJobId:job.id}});
        if (turn.workspaceId !== wsId || turn.idempotencyKey !== job.id) throw new Error('Turn identity mismatch');
        job=update(job,{turnId:turn.id,state:'running',message:'Coding turn accepted by Agent Cloud.'});
      }
    }
    if (!job.turnId) return;
    const {turn}=await cloud(path+'/turns/'+encodeURIComponent(job.turnId),z.object({turn:turnSchema}));
    if(turn.id!==job.turnId || turn.workspaceId!==wsId || turn.idempotencyKey!==job.id) throw new Error('Turn identity mismatch');
    if (turn.status === 'completed' || turn.status === 'failed' || turn.status === 'cancelled') {
      update(job,{cleanup:turn.status,state:'running',message:`Cloud turn ${turn.status}; awaiting confirmed sandbox cleanup.`});return;
    }
    if (ws.state === 'destroyed' || ws.state === 'destroying') { if(job.state !== 'blocked') update(job,{state:'blocked',message:'Workspace destroyed or destroying without a confirmed terminal turn; reconciliation required.'});return; }
    const jobState = turn.status === 'awaiting_approval' ? 'awaiting_approval' : 'running';
    if (job.state !== jobState) update(job,{state:jobState,message:turn.status==='awaiting_approval'?'Human approval required in Agent Cloud.':'Cloud turn pending or running; not verified.'});
  }
  async function tick() {
    if (!running || tickInFlight || !permitted || storageError) return;
    tickInFlight=true;
    try {
      const active=state.jobs.find(j=>!terminal(j)&&j.state!=='queued');
      if(active){
        availability='busy';statusMessage='One Board allocation is in progress or requires reconciliation.';
        try { await reconcile(active); }
        catch {
          const current = state.jobs.find(j=>j.id===active.id);
          if (!storageError && current && !terminal(current) && current.state !== 'blocked') {
            update(current,{state:'blocked',message:'Agent Cloud response unconfirmed or invalid. Allocation held for reconciliation; inspect Agent Cloud.'});
          }
          availability='unavailable';statusMessage='Agent Cloud response unconfirmed; allocation held for reconciliation.';
        }
        return;
      }
      const used=state.jobs.filter(j=>j.allocationStartedAt?.slice(0,7)===now().slice(0,7)).length;
      if (!budget.success || used>=budget.data) { availability='unavailable';statusMessage='Monthly Board allocation limit reached.';return; }
      const health=await cloud('/readyz',readySchema);
      if(!health.ok || !health.db || !health.authConfigured || !health.providers.includes('upstash') || health.defaultProvider!=='upstash'||!health.defaultProviderConfigured){availability='unavailable';statusMessage='Configured Upstash default is not ready.';return;}
      const rows=await workspaces();
      if(rows.filter(w=>w.provider==='upstash' && w.state!=='destroyed' && w.labels.heliosBoardJobId).length>=3){availability='unavailable';statusMessage='Three Board sandboxes retained; inspect and manually release one in Agent Cloud.';return;}
      if(rows.some(w=>w.provider==='upstash' && !['paused','destroyed'].includes(w.state))){availability='busy';statusMessage='Agent Cloud reports an occupied or unresolved Upstash workspace.';return;}
      availability='available';statusMessage='Dedicated Board slot is free; upstream free quota and shared capacity are externally enforced.';
      const queued=state.jobs.find(j=>j.state==='queued');if(!queued||!running) return;
      if(!allowed.has(queued.repoFullName.toLowerCase())){update(queued,{state:'failed',message:'Repository no longer authorized.'});return;}
      if (options.verifyBaseBranch && !await options.verifyBaseBranch(queued.repoFullName, queued.baseBranch)) {
        availability='unavailable';statusMessage='Repository default branch could not be verified or has changed. To resubmit, cancel the queued run, refresh repository metadata, and create a new Ready item.';return;
      }
      // A cancel request or shutdown can arrive while branch metadata is being read.
      if (!running || state.jobs.find(j=>j.id===queued.id)?.state !== 'queued') return;
      let job=update(queued,{state:'allocating',allocationStartedAt:now(),message:'Allocating one Upstash sandbox.'});
      availability='busy';statusMessage='Board allocation in progress.';
      try {
        const {workspace}=await cloud('/v1/workspaces',z.object({workspace:workspaceSchema}),'POST',{name:`board-${job.id}`,provider:'upstash',agentKind:job.agentKind,idleTimeoutSeconds:120,providerConfig:{size:'small',runtime:'node',timeoutMs:300000,gitRepo:`https://github.com/${job.repoFullName}.git`,gitBranch:job.baseBranch,envVarNames},labels:{heliosBoardJobId:job.id},autoStart:true});
        if(!owned(job,workspace))throw new Error('Workspace identity mismatch');
        job=update(job,{workspaceId:workspace.id,message:'Sandbox allocated; preparing coding turn.'});
      } catch { if(!storageError) update(job,{state:'blocked',message:'Allocation unconfirmed; no create retry. Reconciling by job label.'}); }
    } catch { availability='unavailable';statusMessage=storageError?'Queue storage blocked.':'Agent Cloud request unconfirmed; no new allocation until reconciliation.'; }
    finally {tickInFlight=false;if(closed)releaseLock();}
  }
  let timer: ReturnType<typeof setInterval>|undefined;
  function start(){if(running||closed)return;running=true;if(!permitted||storageError)return;void tick();timer=setInterval(()=>void tick(),env.NODE_ENV === 'test' ? options.pollIntervalMs ?? 5000 : 5000);timer.unref();}
  function stop(){closed=true;running=false;if(timer)clearInterval(timer);timer=undefined;if(!tickInFlight)releaseLock();}
  async function handle(req:IncomingMessage,res:ServerResponse):Promise<void>{
    const provided=req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
    if(!auth||!provided||!timingSafeEqual(digest(auth),digest(provided))){response(res,401,{error:'unauthorized'});return;}
    const pathname=new URL(req.url??'/','http://localhost').pathname;
    if(req.method==='GET'&&pathname==='/api/agent-cloud/status'){response(res,200,{configured,enabled:permitted&&!storageError&&!closed,availability:permitted&&!storageError&&!closed?availability:'unavailable',provider:'upstash',agentKind,message:statusMessage});return;}
    if(req.method==='GET'&&pathname==='/api/agent-cloud/jobs'){if(storageError){response(res,503,{error:'queue_storage_blocked'});return;}response(res,200,{jobs:state.jobs.map(publicJob)});return;}
    try {
      if(req.method==='POST'&&pathname==='/api/agent-cloud/jobs'){
        if(!permitted||storageError||closed){response(res,503,{error:'dispatch_unavailable'});return;}
        const parsed=inputSchema.safeParse(await readJson(req));
        if(!parsed.success){response(res,400,{error:'invalid_job'});return;}
        if(!allowed.has(parsed.data.repoFullName.toLowerCase())){response(res,403,{error:'repository_not_authorized'});return;}
        const existing=state.jobs.find(j=>j.workItemId===parsed.data.workItemId);
        if(existing){if(existing.repoFullName.toLowerCase()!==parsed.data.repoFullName.toLowerCase()){response(res,409,{error:'work_item_conflict'});return;}response(res,202,{job:publicJob(existing)});return;}
        if(state.jobs.length>=10000){response(res,503,{error:'queue_storage_limit'});return;}
        const job:Job={...parsed.data,id:randomUUID(),state:'queued',provider:'upstash',agentKind,message:'Queued until a dedicated free-only slot is available.',createdAt:now(),updatedAt:now()};
        persist({...state,jobs:[...state.jobs,job]});response(res,202,{job:publicJob(job)});void tick();return;
      }
      const cancel=pathname.match(/^\/api\/agent-cloud\/jobs\/([A-Za-z0-9_-]+)\/cancel$/);
      if(req.method==='POST'&&cancel){
        if(!permitted||storageError||closed){response(res,503,{error:'dispatch_unavailable'});return;}
        const job=state.jobs.find(j=>j.id===cancel[1]);if(!job||storageError){response(res,404,{error:'job_not_found'});return;}
        if(job.state!=='queued'){response(res,409,{error:'only_queued_job_can_be_cancelled'});return;}
        response(res,200,{job:publicJob(update(job,{state:'cancelled',message:'Cancelled before allocation.'}))});return;
      }
      response(res,404,{error:'not_found'});
    }catch{if(!res.headersSent)response(res,storageError?503:400,{error:storageError?'queue_storage_blocked':'invalid_request'});}
  }
  return {handle,start,stop};
}
