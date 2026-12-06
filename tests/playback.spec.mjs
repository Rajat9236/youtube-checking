import { test, expect } from '@playwright/test';

const mediaHeaderNames = new Set([
  'accept', 'accept-encoding', 'accept-language', 'connection', 'host', 'range', 'referer',
  'sec-ch-ua', 'sec-ch-ua-mobile', 'sec-ch-ua-platform', 'sec-fetch-dest',
  'sec-fetch-mode', 'sec-fetch-site', 'user-agent',
]);

test('plays the local clip and records its requests', async ({ page, baseURL, browser }, testInfo) => {
  const videoUrl = new URL('/sample.webm', baseURL).href;
  const eventUrl = new URL('/api/playback-events', baseURL).href;
  const videoResponses = [];

  // Metadata may be fetched during navigation, before the Play button is clicked.
  page.on('response', response => {
    if (response.url() === videoUrl && response.request().method() === 'GET') {
      videoResponses.push(response);
    }
  });

  await page.goto('/sample');
  const button = page.getByRole('button', { name: 'Play sample' });

  const [response] = await Promise.all([
    page.waitForResponse(response =>
      response.url() === eventUrl &&
      response.request().method() === 'POST'
    ),
    button.click(),
  ]);

  const video = await page.locator('video').evaluate(player => ({
    url: player.currentSrc,
    durationSeconds: player.duration,
    ended: player.ended,
  }));
  const videoRequests = await Promise.all(videoResponses.map(async videoResponse => {
    const request = videoResponse.request();
    const headers = Object.fromEntries(
      Object.entries(await request.allHeaders()).filter(([name]) => mediaHeaderNames.has(name)),
    );
    return {
      method: request.method(),
      url: request.url(),
      headers,
      payload: request.postData(),
      responseStatus: videoResponse.status(),
    };
  }));
  await testInfo.attach('video-request.json', {
    contentType: 'application/json',
    body: JSON.stringify({
      video,
      browser: {
        name: browser.browserType().name(),
        version: browser.version(),
        viewport: page.viewportSize(),
      },
      requests: videoRequests,
    }, null, 2),
  });

  const request = response.request();
  const payload = request.postDataJSON();
  await testInfo.attach('playback-request.json', {
    contentType: 'application/json',
    body: JSON.stringify({
      method: request.method(),
      path: '/api/playback-events',
      headers: { 'content-type': await request.headerValue('content-type') },
      payload: {
        event: payload?.event === 'playback_finished' ? payload.event : '[unexpected]',
        clipId: payload?.clipId === 'sample' ? payload.clipId : '[unexpected]',
      },
      responseStatus: response.status(),
    }, null, 2),
  });

  expect(video.url).toBe(videoUrl);
  expect(video.ended).toBe(true);
  expect(videoRequests.length, 'The browser requested the sample video').toBeGreaterThan(0);
  expect(response.status()).toBe(204);
  expect(payload).toEqual({ event: 'playback_finished', clipId: 'sample' });
  await expect(page.getByRole('status')).toHaveText('Playback event accepted');
});
