# Playback telemetry demo

This local app plays the included three-second `sample.webm` clip and sends a completion event to its own server. The Playwright suite runs at desktop and mobile widths.

From this folder in PowerShell:

```powershell
npm install
$env:PLAYWRIGHT_SKIP_BROWSER_GC = '1'
npx playwright install chromium
npm test
npm run report
```

Open **video-request.json** under either test to see the clip URL, browser version and viewport, and the media requests with their recorded headers, bodies and response statuses. The media request capture keeps only the browser and media headers listed in the test. **playback-request.json** shows the separate completion event and its JSON body.

The test starts and stops its own server on port 4173. For a manual run, use `npm start` and open http://localhost:4173/. Stop the manual server before running the suite.

Run `npm run dev` for a watched server on http://localhost:4174/. It reloads `index.html`, `sample.html`, `server.mjs`, and `sample.webm` on save. Browser tabs open to `/`, `/sample`, or `/autoplay` refresh automatically. The main page plays the video linked in its `url` query parameter, for example http://localhost:4174/?url=https%3A%2F%2Fwww.youtube.com%2Fshorts%2FiJqu63f4OiE. YouTube watch, Shorts, live, embed and youtu.be links become a muted, autoplaying `youtube-nocookie.com` embed, keeping any `t=` or `start=` time. Other http(s) links are embedded unchanged.

Open `/sample` to start the local clip with the **Play sample** button. Open `/autoplay` to start it muted on each page load. Both pages send `POST /api/playback-events` when the clip ends.

