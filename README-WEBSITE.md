# Rod Solutions LLC

The site is static HTML, CSS and JavaScript. Serve this directory with
`python -m http.server 8000` and visit http://localhost:8000. No build is required.

## Content

Use the original images in assets/images as source material for the smaller WebP
files. Gallery links marked with data-slide also supply the homepage slideshow.
Keep the first slide and hero image in sync. The slide count updates automatically.
The font licenses are in assets/fonts.

The contact details, three Google reviews, license identifiers and coverage figures
come from the existing site. Confirm changes against company records. The testing
section covers coordination only.

## Estimate requests

The form posts multipart data to the existing Basin endpoint. JavaScript requests
a JSON response and preserves entries on failure. Native submission works without
JavaScript. Keep the attachment field name and service values consistent with
Basin and the service links.

## Browser checks

Install Python Playwright and Chromium, then run from the repository root.

```sh
npm install --prefix /tmp/rod-check axe-core
AXE_PATH=/tmp/rod-check/node_modules/axe-core/axe.min.js python tests/browser.py
```

The test intercepts all browser requests, serves local files and simulates
Basin failure and success. It cannot confirm delivery to the business inbox.
Before release, verify delivery with a clearly labeled test on an approved host.
