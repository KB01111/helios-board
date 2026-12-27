// @vitest-environment node
import http from 'node:http';
import { chmodSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAgentCloudDispatcher } from '../../server/agentCloud';

const input = { workItemId: 'item-1', repoFullName: 'KB01111/helios', baseBranch: 'master', title: 'Fix UI', objective: 'Restore controls', description: 'Fix the controls.', acceptanceCriteria: ['Tests pass'] };
const resources: (() => void)[] = [];
afterEach(() => { for (const dispose of resources.splice(0).reverse()) dispose(); vi.restoreAllMocks(); });

async function fixture(overrides: NodeJS.ProcessEnv = {}, verifyBaseBranch?: (repo: string, branch: string) => Promise<boolean>) {
  const dir = mkdtempSync(join(tmpdir(), 'helios-cloud-test-'));
  resources.push(() => rmSync(dir, { recursive: true, force: true }));
  const env = { NODE_ENV: 'test', HELIOS_API_AUTH_TOKEN: 'board-auth', HELIOS_ALLOWED_REPOS: 'KB01111/helios', HELIOS_AGENT_CLOUD_ENABLED: 'true', HELIOS_AGENT_CLOUD_FREE_ONLY: 'true', HELIOS_AGENT_CLOUD_URL: 'https://cloud.example.test', HELIOS_AGENT_CLOUD_TOKEN: 'cloud-secret', HELIOS_AGENT_CLOUD_STATE_FILE: join(dir, 'state.json'), ...overrides };
  const dispatcher = createAgentCloudDispatcher(env, { pollIntervalMs: 20, verifyBaseBranch });
  resources.push(() => dispatcher.stop());
  const server = http.createServer((req, res) => void dispatcher.handle(req, res));
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  resources.push(() => { server.closeAllConnections(); server.close(); });
  const address = server.address() as { port: number };
  const request = async (path: string, method = 'GET', body?: unknown, auth = 'board-auth') => {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/agent-cloud${path}`, { method, headers: { authorization: `Bearer ${auth}`, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, json: await response.json() };
  };
  return { dispatcher, request, env };
}

describe('Agent Cloud dispatcher', () => {
  it('rejects unauthorized and out-of-scope requests and duplicate work items', async () => {
    const { request } = await fixture();
    expect((await request('/jobs', 'GET', undefined, 'wrong')).status).toBe(401);
    expect((await request('/jobs', 'POST', { ...input, repoFullName: 'other/repo' })).status).toBe(403);
    const first = await request('/jobs', 'POST', input);
    const second = await request('/jobs', 'POST', input);
    expect(first.status).toBe(202);
    expect(second.json.job.id).toBe(first.json.job.id);
    expect((await request('/jobs')).json.jobs).toHaveLength(1);
    expect(JSON.stringify(await request('/jobs'))).not.toContain('cloud-secret');
  });
  it.each(['-unsafe', 'HEAD', 'release/.hidden', 'release.lock/hotfix', 'release..stable', 'release//stable', 'release@{1}', 'release:stable', 'release\\stable', 'release\nstable'])('rejects invalid literal branch %j', async (baseBranch) => {
    const { request } = await fixture();
    expect(await request('/jobs', 'POST', { ...input, baseBranch })).toEqual({
      status: 400,
      json: { error: 'invalid_job' },
    });
  });
  it('does not allocate when the requested branch is no longer the verified repository default', async () => {
    const { dispatcher, request } = await fixture({}, async () => false);
    const actualFetch = globalThis.fetch;
    const allocate = vi.fn();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (resource, init) => {
      const url = new URL(String(resource));
      if (url.hostname !== 'cloud.example.test') return actualFetch(resource, init);
      if (url.pathname === '/readyz') return new Response(JSON.stringify({ok:true,db:true,authConfigured:true,defaultProvider:'upstash',defaultProviderConfigured:true,providers:['upstash']}));
      if (init?.method === 'POST') allocate();
      return new Response(JSON.stringify({workspaces:[]}));
    });
    const { json: { job } } = await request('/jobs','POST',input);
    dispatcher.start();
    await vi.waitFor(async () => expect((await request('/status')).json.message).toMatch(/default branch/i));
    expect(allocate).not.toHaveBeenCalled();
    expect((await request('/jobs')).json.jobs[0].state).toBe('queued');
    expect((await request(`/jobs/${job.id}/cancel`, 'POST')).status).toBe(200);
    expect((await request('/jobs', 'POST', input)).json.job).toMatchObject({ id: job.id, state: 'cancelled' });
    expect((await request('/jobs', 'POST', { ...input, workItemId: 'item-2' })).json.job).toMatchObject({ workItemId: 'item-2', state: 'queued' });
  });
  it('fails closed without explicit free-only confirmation', async () => {
    const { request } = await fixture({ HELIOS_AGENT_CLOUD_FREE_ONLY: 'false' });
    expect((await request('/status')).json.availability).toBe('unavailable');
    expect((await request('/jobs', 'POST', input)).status).toBe(503);
  });
});

describe('Agent Cloud lifecycle with synthetic upstream', () => {
  it('uses one Upstash slot, idempotent turns, confirms cleanup then admits next job', async () => {
    const { dispatcher, request } = await fixture();
    const actualFetch = globalThis.fetch;
    const calls: string[] = [];
    let ws: { id: string; provider: string; agentKind: string; labels: Record<string,string>; state: string } | undefined;
    let turn: { id: string; workspaceId: string; status: string; idempotencyKey: string } | undefined;
    const allocatedBranches: string[] = [];
    let completeFirst = false;
    let allocations = 0;
    vi.spyOn(globalThis,'fetch').mockImplementation(async (resource, init) => {
      const url = new URL(String(resource));
      if (url.hostname !== 'cloud.example.test') return actualFetch(resource, init);
      expect(new Headers(init?.headers).get('authorization')).toBe('Bearer cloud-secret');
      expect(init?.redirect).toBe('error');
      const path=url.pathname; const method=init?.method??'GET';calls.push(method+' '+path);
      const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}});
      if(path==='/readyz') return json({ok:true,db:true,authConfigured:true,defaultProvider:'upstash',defaultProviderConfigured:true,providers:['mock','upstash']});
      if(path==='/v1/workspaces'&&method==='GET')return json({workspaces:ws?[ws]:[]});
      if(path==='/v1/workspaces'&&method==='POST'){
        allocations++;
        expect(ws?.state==='paused'||ws===undefined).toBe(true);
        const b=JSON.parse(String(init?.body));expect(b.provider).toBe('upstash');expect(b.providerConfig.envVarNames).toEqual(['OPENAI_API_KEY','GITHUB_TOKEN']);expect(b.providerConfig.timeoutMs).toBe(300000);
        allocatedBranches.push(b.providerConfig.gitBranch);
        ws={id:'ws'+allocations,provider:b.provider,agentKind:b.agentKind,labels:b.labels,state:'running'};turn=undefined;return json({workspace:ws},201);
      }
      if(path===`/v1/workspaces/${ws?.id}`&&method==='GET')return json({workspace:ws});
      if(path===`/v1/workspaces/${ws?.id}/turns`&&method==='POST'){
        const b=JSON.parse(String(init?.body));expect(b.idempotencyKey).toBe(ws?.labels.heliosBoardJobId);expect(b.prompt).toContain('Never merge');turn={id:'turn'+allocations,workspaceId:ws!.id,status:'running',idempotencyKey:b.idempotencyKey};return json({turn},202);
      }
      if(path===`/v1/workspaces/${ws?.id}/turns/${turn?.id}`&&method==='GET')return json({turn:{...turn,status:completeFirst&&allocations===1?'completed':'running'}});
      if(path===`/v1/workspaces/${ws?.id}/pause`&&method==='POST'){ws!.state='paused';return json({workspace:ws});}
      throw new Error('Unexpected request '+method+' '+path);
    });
    expect((await request('/jobs','POST',{...input,baseBranch:'release+stable'})).status).toBe(202);
    expect((await request('/jobs','POST',{...input,workItemId:'item-2',baseBranch:'réparation'})).status).toBe(202);
    dispatcher.start();
    await vi.waitFor(async()=>expect((await request('/jobs')).json.jobs[0].state).toBe('running'));
    expect(allocations).toBe(1);
    expect((await request('/jobs')).json.jobs[1].state).toBe('queued');
    completeFirst=true;
    await vi.waitFor(async()=>expect((await request('/jobs')).json.jobs[0].state).toBe('completed'));
    await vi.waitFor(()=>expect(allocatedBranches).toEqual(['release+stable', 'réparation']));
    expect(calls).toContain('POST /v1/workspaces/ws1/pause');
    expect((await request('/jobs')).json.jobs[0].message).toContain('Independent PR verification required');
  });
  it('does not retry unconfirmed sandbox create and does not dispatch next queued job', async () => {
    const { dispatcher, request }=await fixture();
    const actualFetch=globalThis.fetch;let creates=0;let lists=0;
    vi.spyOn(globalThis,'fetch').mockImplementation(async (resource, init) => {
      const url=new URL(String(resource));if(url.hostname!=='cloud.example.test')return actualFetch(resource,init);
      if(url.pathname==='/readyz')return Response.json({ok:true,db:true,authConfigured:true,defaultProvider:'upstash',defaultProviderConfigured:true,providers:['upstash']});
      if(url.pathname==='/v1/workspaces'&&init?.method==='POST'){creates++;throw new Error('Network failed after create');}
      if(url.pathname==='/v1/workspaces'){lists++;return Response.json({workspaces:[]});}
      throw new Error('Unexpected request');
    });
    await request('/jobs','POST',input);await request('/jobs','POST',{...input,workItemId:'item-2'});
    dispatcher.start();
    await vi.waitFor(()=>expect(lists).toBeGreaterThan(2));
    const jobs=(await request('/jobs')).json.jobs;
    expect(jobs[0].state).toBe('blocked');expect(jobs[1].state).toBe('queued');expect(creates).toBe(1);
  });
});

 it('fails closed with simultaneous dispatcher, and durable queue reopens only after graceful stop', async () => {
  const { dispatcher, request, env } = await fixture();
  await request('/jobs','POST',input);
  const second=await fixture(env);
  expect((await second.request('/status')).json.enabled).toBe(false);
  expect((await second.request('/jobs')).status).toBe(503);
  second.dispatcher.stop();
  dispatcher.stop();
  const reopened=await fixture(env);
  expect((await reopened.request('/jobs')).json.jobs).toHaveLength(1);
 });

it.each(['oversized','invalid','destroyed-after-terminal'] as const)('reconciles blocked status and verified terminal destroyed workspace: %s', async mode => {
  const { dispatcher, request }=await fixture();
  const actualFetch=globalThis.fetch;
  let phase: 'running'|'fault'|'destroyed'|'complete'='running';
  let allocations=0;
  let pauseAttempts=0;
  let ws: {id:string;provider:string;agentKind:string;labels:Record<string,string>;state:string}|undefined;
  let turn: {id:string;workspaceId:string;idempotencyKey:string;status:string}|undefined;
  vi.spyOn(globalThis,'fetch').mockImplementation(async (resource,init)=>{
    const url=new URL(String(resource));if(url.hostname!=='cloud.example.test')return actualFetch(resource,init);
    const method=init?.method??'GET'; const path=url.pathname;
    if(path==='/readyz')return Response.json({ok:true,db:true,authConfigured:true,defaultProvider:'upstash',defaultProviderConfigured:true,providers:['upstash']});
    if(path==='/v1/workspaces'&&method==='GET')return Response.json({workspaces:ws?[ws]:[]});
    if(path==='/v1/workspaces'&&method==='POST'){
      allocations++;const body=JSON.parse(String(init?.body));ws={id:'ws'+allocations,provider:body.provider,agentKind:body.agentKind,labels:body.labels,state:'running'};return Response.json({workspace:ws},{status:201});
    }
    if(path===`/v1/workspaces/${ws?.id}`&&method==='GET')return Response.json({workspace:{...ws,state:phase==='destroyed'&&allocations===1?'destroyed':ws?.state}});
    if(path===`/v1/workspaces/${ws?.id}/turns`&&method==='POST'){
      const body=JSON.parse(String(init?.body));turn={id:'turn'+allocations,workspaceId:ws!.id,idempotencyKey:body.idempotencyKey,status:'running'};return Response.json({turn},{status:202});
    }
    if(path===`/v1/workspaces/${ws?.id}/turns/${turn?.id}`&&method==='GET'){
      if(phase==='fault'&&allocations===1){return mode==='oversized'?Response.json({turn:{...turn,output:'x'.repeat(2_000_100)}}):Response.json({turn:{malformed:true}});}
      if((phase==='destroyed'||phase==='complete')&&allocations===1)return Response.json({turn:{...turn,status:'completed'}});
      return Response.json({turn});
    }
    if(path===`/v1/workspaces/${ws?.id}/pause`&&method==='POST'){
      pauseAttempts++;if(mode==='destroyed-after-terminal'){phase='destroyed';ws!.state='destroyed';throw new Error('Operator destroyed after terminal result');}
    }
    throw new Error('Unexpected request');
  });
  await request('/jobs','POST',input);await request('/jobs','POST',{...input,workItemId:'item-2'});dispatcher.start();
  await vi.waitFor(async()=>expect((await request('/jobs')).json.jobs[0].state).toBe('running'));
  if(mode==='destroyed-after-terminal'){
    phase='complete';await vi.waitFor(()=>expect(pauseAttempts).toBe(1));
  }else{
    phase='fault';await vi.waitFor(async()=>expect((await request('/jobs')).json.jobs[0].state).toBe('blocked'));
    expect(allocations).toBe(1);phase='destroyed';ws!.state='destroyed';
  }
  await vi.waitFor(async()=>expect((await request('/jobs')).json.jobs[0].state).toBe('completed'));
  expect((await request('/jobs')).json.jobs[0].message).toContain('destroyed');
  await vi.waitFor(()=>expect(allocations).toBe(2));
  expect(pauseAttempts).toBe(mode==='destroyed-after-terminal'?1:0);
});

 it('blocks changed Cloud credentials and state directory writable by group', async () => {
  const { dispatcher, request, env } = await fixture();
  await request('/jobs','POST',input);dispatcher.stop();
  const rotated=await fixture({...env,HELIOS_AGENT_CLOUD_TOKEN:'another-principal'});
  expect((await rotated.request('/status')).json.enabled).toBe(false);
  expect((await rotated.request('/jobs')).status).toBe(503);rotated.dispatcher.stop();
  chmodSync(dirname(env.HELIOS_AGENT_CLOUD_STATE_FILE!),0o770);
  const unsafe=await fixture(env);expect((await unsafe.request('/status')).json.enabled).toBe(false);
  expect((await unsafe.request('/jobs','POST',input)).status).toBe(503);
 });
