import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'artifacts/screenshots');
const RECORDING_DIR = path.resolve(process.cwd(), 'artifacts/recordings');

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
fs.mkdirSync(RECORDING_DIR, { recursive: true });

test.describe('Helios Board — Full E2E, Visual Artifacts & Responsive Review', () => {
  test('captures all flagship desktop & mobile views, tests workflows and records interaction video', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: {
        dir: RECORDING_DIR,
        size: { width: 1440, height: 900 },
      },
    });
    const page = await context.newPage();

    // 1. Desktop Board — Dark Mode (1440px)
    await page.goto('/board');
    await expect(page.getByTestId('stage-column-idea')).toBeVisible();
    await expect(page.getByTestId('stage-column-verifying')).toBeVisible();
    await expect(page.getByText('CI passed · Waiting for Windows runtime verification')).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '01-desktop-board-dark.png'),
      fullPage: false,
    });

    // Check 1920px wide viewport cleanliness
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.waitForTimeout(200);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'viewport-1920-dark.png'),
    });
    await page.setViewportSize({ width: 1440, height: 900 });

    // 2. Desktop Board — Light Mode
    await page.getByRole('button', { name: /Switch to light theme/i }).click();
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '02-desktop-board-light.png'),
    });
    // Switch back to dark mode for remaining showcase shots
    await page.getByRole('button', { name: /Switch to dark theme/i }).click();
    await page.waitForTimeout(200);

    // 3. Work Item Detail Panel (GPU animations hero card)
    await page
      .getByTestId('kanban-card-hl_verify_gpu')
      .getByRole('button', { name: 'Improve GPU-accelerated desktop animations', exact: true })
      .click();
    await expect(page).toHaveURL(/\/board\/item\/hl_verify_gpu$/);
    await expect(
      page.getByRole('dialog').getByText('CI passed · Waiting for Windows runtime verification'),
    ).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '03-work-item-detail-panel.png'),
    });

    // 7. Verification Evidence & Visual Comparison Slider
    await page.getByRole('tab', { name: 'Verification' }).click();
    await expect(page.getByText('Demo sample', { exact: true })).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '07-verification-evidence.png'),
    });

    // Exercise interactive slider + split mode
    const slider = page.getByRole('slider', { name: /Visual comparison split position/i });
    await slider.fill('72');
    await page.getByRole('button', { name: 'Split' }).click();
    await expect(page.getByText('Before (main · 8f31d0)')).toBeVisible();

    // Exercise Demo Simulation: Complete Verification -> moves to Ready for Merge!
    await page.getByRole('tab', { name: 'Pull Request' }).click();
    await expect(page.getByText(/Demo simulation controls/i)).toBeVisible();
    await page.getByRole('button', { name: /Simulate verification pass/i }).click();
    await expect(
      page.getByRole('dialog').getByText(/Ready to merge PR #142 on GitHub/i),
    ).toBeVisible();

    // Close detail panel with Escape
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/board$/);

    // Verify card moved to Ready for Merge column
    await expect(
      page.getByTestId('stage-column-ready_for_merge').getByTestId('kanban-card-hl_verify_gpu'),
    ).toBeVisible();

    // 4. New Idea Experience + Persistence across reload
    await page.getByRole('button', { name: 'New Idea' }).click();
    await expect(page.getByText('Capture New Idea')).toBeVisible();
    await page.getByLabel(/What do you want to build or resolve/i).fill('Add automated Playwright visual diff gate');
    await page.getByLabel(/Context & intent/i).fill('Ensure desktop and mobile layouts never regress on pull requests.');
    await page.getByRole('button', { name: /Definition of done/i }).click();
    await page.getByPlaceholder(/Add a verifiable completion criterion/i).fill('Capture 1440px and 390px snapshots per commit');
    await page.waitForTimeout(200);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '04-new-idea-dialog.png'),
    });
    await page.getByRole('button', { name: 'Mark as Ready' }).click();
    await expect(
      page.getByTestId('stage-column-ready').getByText('Add automated Playwright visual diff gate'),
    ).toBeVisible();

    // Reload to verify local persistence
    await page.reload();
    await expect(
      page.getByTestId('stage-column-ready').getByText('Add automated Playwright visual diff gate'),
    ).toBeVisible();

    // Keyboard-accessible movement via card action menu
    const newCard = page.getByTestId('stage-column-ready').locator('article').first();
    await newCard.getByRole('button', { name: /Actions for Add automated Playwright visual diff gate/i }).click();
    await page.getByRole('menuitem', { name: 'Move to Building' }).click();
    await expect(
      page.getByTestId('stage-column-building').getByText('Add automated Playwright visual diff gate'),
    ).toBeVisible();

    // Drag-and-drop interaction from Building -> Verifying (recorded on video)
    const dragHandle = page
      .getByTestId('stage-column-building')
      .getByRole('button', { name: /Drag Add automated Playwright visual diff gate/i });
    const verifyingCol = page.getByTestId('stage-column-verifying');
    const handleBox = await dragHandle.boundingBox();
    const targetBox = await verifyingCol.boundingBox();
    if (handleBox && targetBox) {
      await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
      await page.mouse.down();
      await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + 120, { steps: 14 });
      await page.mouse.up();
      await page.waitForTimeout(300);
    }

    // 8. Command Palette (Ctrl+K)
    await page.keyboard.press('Control+k');
    await expect(page.getByPlaceholder(/Search work items, PRs, projects/i)).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '08-command-palette.png'),
    });
    await page.keyboard.press('Escape');

    // 5. Needs Attention View
    await page.getByRole('link', { name: /Needs Attention/i }).click();
    await expect(page).toHaveURL(/\/attention$/);
    await expect(page.getByRole('heading', { name: 'Needs Attention' })).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '05-needs-attention.png'),
    });

    // 6. Pull Request Inbox
    await page.getByRole('link', { name: /Pull Requests/i }).click();
    await expect(page).toHaveURL(/\/pull-requests$/);
    await expect(page.getByRole('heading', { name: 'Pull Requests' })).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '06-pull-requests-inbox.png'),
    });

    // Inspect 1024px and 768px responsive viewports on Board
    await page.getByRole('link', { name: /^Board$/i }).click();
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.waitForTimeout(200);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'viewport-1024-dark.png'),
    });

    await page.setViewportSize({ width: 768, height: 1024 });
    await page.waitForTimeout(200);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'viewport-768-dark.png'),
    });

    // Save video path before closing context
    const video = page.video();
    await context.close();
    if (video) {
      const videoPath = await video.path();
      const targetVideo = path.join(RECORDING_DIR, 'helios-board-interactions.webm');
      if (fs.existsSync(videoPath)) {
        fs.copyFileSync(videoPath, targetVideo);
        if (videoPath !== targetVideo) {
          fs.rmSync(videoPath, { force: true });
        }
      }
    }
  });

  test('verifies mobile web (390px) has zero horizontal overflow and captures mobile screenshots', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();

    await page.goto('/board');
    await expect(page.getByRole('tablist', { name: 'Lifecycle stages' })).toBeVisible();
    await page.waitForTimeout(250);

    // Assert zero horizontal page overflow on 390px mobile screen
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);

    // 9. Mobile Board
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '09-mobile-board.png'),
    });

    // 10. Mobile Work Item Details
    await page
      .getByTestId('kanban-card-hl_verify_gpu')
      .getByRole('button', { name: 'Improve GPU-accelerated desktop animations', exact: true })
      .click();
    await expect(page).toHaveURL(/\/board\/item\/hl_verify_gpu$/);
    await page.waitForTimeout(250);

    const detailOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(detailOverflow).toBe(false);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '10-mobile-work-item-details.png'),
    });

    await context.close();
  });
});
