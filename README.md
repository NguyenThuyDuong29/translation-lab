# Translation Lab — Private Edition

## Project contents
- `index.html`: frontend (dark UI, translation editor, color-coded review, notes, local history).
- `functions/api/evaluate.js`: Cloudflare Pages Function. Calls Gemini from the server so the main API key is not exposed in browser source.

## Before deployment
1. Create a Cloudflare account and a Pages project.
2. Upload this project directory (or connect a Git repository) to Cloudflare Pages.
3. Set the build output directory to the project root. For a static site with Pages Functions, follow Cloudflare's Pages Functions deployment instructions; the `functions/` directory must be included in the deployed project.
4. In Pages > Settings > Variables and Secrets, add a **Secret** named `GEMINI_API_KEY` with your Gemini API key. Do not put the key in `index.html` or a public repository.
5. Deploy/redeploy after adding the secret.

## Make the website private
1. In Cloudflare dashboard open Workers & Pages > your Pages project > Settings.
2. Enable the Access policy for the Pages project.
3. In Zero Trust > Access > Applications, configure the application hostname for your `PROJECT.pages.dev` production hostname.
4. Create an Allow policy limited to your own email address. Email one-time PIN is convenient.
5. Test in a private/incognito browser window: the Access login should appear before the website loads.

Cloudflare may create an Access policy for preview deployments separately. Check that the production `PROJECT.pages.dev` hostname itself is covered. Do not assume the site is private until you have tested it from a logged-out browser.

## Notes and privacy
- Notes and local translation history are stored in this browser's `localStorage`; they do not sync automatically across devices.
- The Cloudflare Access gate controls who can open the site. It does not make browser storage cloud-synced.
- The server-side `GEMINI_API_KEY` is used by default. The optional key field is held in `sessionStorage` only for the current browser session and is sent to the function as a request header. Leave it blank to use the server key.
- Do not enter sensitive personal information into translation exercises. Text sent for evaluation is sent to Google Gemini.
- URL extraction uses the public AllOrigins proxy. Some sites block proxy access or require JavaScript/login; extraction is not guaranteed.
- The project has no database or multi-user account system. It is a private single-user study tool, not a multi-user SaaS product.

## Local preview
A plain static preview can be opened by opening `index.html`. The AI grading endpoint will only work after deploying the Pages Function and setting `GEMINI_API_KEY`.
