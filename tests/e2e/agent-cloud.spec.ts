import { expect, test } from '@playwright/test';

test('explicit live queue, actual status and no demo dispatch or browser credential persistence', async ({ page }) => {
  const repo = { id: 'gh_test_board', name: 'Test Board', repoFullName: 'example/test-board', description: 'Synthetic fixture', defaultBaseBranch: 'master', isDemo: false };
  const jobs: Array<Record<string, unknown>> = [];
  let cloudCalls = 0;
  let allocations = 0;
  await page.route('**/api/github/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const data = path.endsWith('/status') ? {configured:true, authenticated: true, readOnly:true, allowedRepos:[repo.repoFullName],rateLimitRemaining:100,lastSyncedAt:new Date().toISOString(),rateLimitResetAt:null,errorMessage:null} : path.endsWith('/repos') ? {repositories:[repo]} : path.endsWith('/pulls') ? {items:[], page:1,hasNextPage:false,observedAt:new Date().toISOString(),rateLimitRemaining:100} : {ok:true};
    await route.fulfill({ json: data });
  });
  await page.route('**/api/agent-cloud/**', async route => {
    cloudCalls++;
    expect(route.request().headers().authorization).toBe('Bearer fixture-board-session');
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/status')) return route.fulfill({json:{configured:true,enabled:true,availability:'busy',provider:'upstash',agentKind:'codex',message:'One slot occupied; jobs wait.'}});
    if (path.endsWith('/jobs') && route.request().method()==='POST') {
      allocations++;
      const input=route.request().postDataJSON();
      expect(input).toMatchObject({ repoFullName:repo.repoFullName,baseBranch:'master',title:'Implement queue fixture' });
      expect(input).not.toHaveProperty('token');
      const job = {id:'fixture-job',workItemId:input.workItemId,repoFullName:input.repoFullName,state:'queued',provider:'upstash',agentKind:'codex',message:'Waiting for capacity',createdAt:'2026-01-01T00:00:00Z',updatedAt:'2026-01-01T00:00:00Z'};
      jobs.push(job);
      return route.fulfill({ status:202,json:{job} });
    }
    if(path.endsWith('/cancel')) { jobs[0]!.state='cancelled'; return route.fulfill({json:{job:jobs[0]}}); }
    return route.fulfill({json:{jobs}});
  });
  await page.goto('/settings');
  await expect(page.getByText('Demo does not contact Agent Cloud.')).toBeVisible();
  expect(cloudCalls).toBe(0);
  await page.getByRole('button',{name:/Live workspace/}).click();
  await page.getByLabel('Local adapter session token (in-memory only)').fill('fixture-board-session');
  await page.getByRole('button',{name:'Authenticate',exact:true}).click();
  await expect(page.getByText('One slot occupied; jobs wait.')).toBeVisible();
  await page.getByRole('link',{name:'Board',exact:true}).click();
  await page.getByRole('button',{name:'New Idea',exact:true}).click();
  await page.getByLabel(/What do you want to build or resolve/).fill('Implement queue fixture');
  await page.getByLabel('Repository / Project').click();
  await page.getByRole('option',{name:'Test Board'}).click();
  await page.getByRole('button',{name:'Mark as Ready'}).click();
  await page.getByRole('button',{name:'Implement queue fixture',exact:true}).click();
  const panel = page.getByRole('region',{name:'Agent Cloud execution'});
  await expect(panel.getByRole('button',{name:'Queue coding run'})).toBeEnabled();
  expect(allocations).toBe(0);
  await panel.getByRole('button',{name:'Queue coding run'}).click();
  expect(allocations).toBe(0);
  await panel.getByRole('button',{name:'Confirm queue'}).click();
  await expect(panel.getByText('Queued · waiting for capacity')).toBeVisible();
  expect(allocations).toBe(1);
  await panel.getByRole('button',{name:'Cancel queued run'}).click();
  await expect(panel.getByText('Cancelled',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain('fixture-board-session');
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain('fixture-job');
  await page.keyboard.press('Escape');
  await page.getByRole('link',{name:'Settings',exact:true}).click();
  await page.getByRole('button',{name:/Disconnect & clear cache/}).click();
  await expect(page.getByText('Authenticate the Board session above.')).toBeVisible();
  await page.getByRole('button',{name:/Demo workspace/}).click();
  await expect(page.getByText('Demo does not contact Agent Cloud.')).toBeVisible();
  expect(allocations).toBe(1);
});
