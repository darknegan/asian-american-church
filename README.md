# Gospel Community Church — website

Public marketing site for **Gospel Community Church** ([gospelcommchurch.com](https://gospelcommchurch.com)), built with Angular.

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 21.2.5.

## Design (Figma)

Figma file URL and `fileKey` for MCP/API use: [docs/figma.md](docs/figma.md).

## Development server

### Angular only (no live events API)

```bash
ng serve
```

Open `http://localhost:4200/`. The `/events` page calls `/api/pco/events`, so without the Worker you will see an error state unless you proxy API traffic.

### Angular with live production API (local UI only)

```bash
npm run start:live-api
```

Proxies `/api` to `https://gospelcommchurch.com` using `proxy.live.conf.json`.

### Full stack with PCO mock fixtures (recommended)

```bash
cp .dev.vars.example .dev.vars   # enables PCO_USE_MOCK=true
npm run preview                  # build + wrangler dev (default http://localhost:8787)
```

Wrangler runs the Cloudflare Worker (`worker/index.ts`) ahead of static assets for `/api/*`. With `PCO_USE_MOCK=true`, `/api/pco/events` returns normalized fixture data — no Planning Center credentials required.

Production secrets (set in the Cloudflare dashboard, not in git):

- `PCO_APP_ID` / `PCO_SECRET` — Planning Center Personal Access Token (HTTP Basic Auth)
- Unset `PCO_USE_MOCK` in production

### Church Center “Request an Event” (Option A)

Edit `CHURCH_CENTER_EVENT_REQUEST_URL` in `src/app/shared/church-center.urls.ts`. When Drake shares the public Church Center form URL, paste it there. Append `?open-in-church-center-modal=true` to test the modal once the real link is available. While the constant is empty, `/events` simply omits the “Request an Event” button.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
