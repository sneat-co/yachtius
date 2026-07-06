# yachtius

**Yachtius** — *everything about your boat in one place.* The owner-side vessel
management app of the [Sneat](https://github.com/sneat-co) ecosystem for boat and
yacht owners: sailing yachts, motor yachts, catamarans, cruisers and small
private boats. Vessel profile, registration, insurance, marina berth, haul-outs,
winterisation, maintenance & engine logs, rigging/sails, safety-equipment
inventory with expiry dates, voyage logs, crew & suppliers, documents and running
costs — one home per boat. Built for ordinary boat owners, not just superyachts.

Yachtius is a **compose-not-fork** product over the Sneat graph: a vessel *is* an
[`assetus`](https://github.com/sneat-co/assetus) asset (and so is every engine,
sail, electronic and piece of safety gear), composed with Documentus (records),
Calendarius (haul-outs & renewals), Contactus (crew/marinas/surveyors),
Trackus/AnyMeter (engine hours & fuel), ReQuoter (quotes) and Surpriseless (cost
forecast). Water-craft sibling of **Motorius**.

Product vision and the SpecScore Idea + Features live in
[`backstage`](https://github.com/sneat-co/backstage): `spec/ideas/yachtius.md`
and `spec/features/yachtius/**`.

## Live app & deployment

**yachtius.app is live** — the Astro landing plus the root-mounted Angular boats
cockpit, served by one Cloudflare worker.

The deployable origin (landing + app) is built and deployed from the
[`assetus`](https://github.com/sneat-co/assetus) repo at `landings-yachtius/`
(its `pnpm build` builds this marketing landing *and* the `yachtius-app` Angular
surface, then assembles a single `dist/`). The app source lives in
`assetus/frontend/apps/yachtius-app`.

This repo's `landings/` is the **marketing-content source**; mirror any copy
changes into `assetus/landings-yachtius/` until the two are consolidated. Do
**not** run this repo's deploy workflow — it would clobber the app-hosting
worker (see `.github/workflows/deploy-landings.yml`).

## `landings/` — the marketing site (yachtius.app)

A static **Astro** landing site, deployed to **Cloudflare** (Workers static
assets) at the `yachtius.app` root. This follows the Sneat
**site-hosting-pattern**: a fast, crawlable Astro landing owns the root (`/`),
and the signed-in Angular app will later mount under the `/pwa/` path prefix
(the `.app`-TLD variant of the pattern).

```sh
cd landings
pnpm install
pnpm dev       # local dev server
pnpm build     # static build -> landings/dist
pnpm preview   # preview the static build
```

### Deploy

`landings/wrangler.jsonc` declares the worker (`yachtius`) and attaches
`yachtius.app` + `www.yachtius.app` as Cloudflare **Custom Domains**. Deploy is
manual via the **Deploy landings (Cloudflare)** GitHub Action
(`workflow_dispatch`), which requires the `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID` repository secrets. Locally:

```sh
cd landings
pnpm build
npx wrangler deploy --config wrangler.jsonc
```

> Attaching/creating a custom domain requires the deploy token to carry
> `Zone:DNS:Edit` for the `yachtius.app` zone. A `workers`-only token can still
> publish the worker to `yachtius.<subdomain>.workers.dev`; attach the custom
> domain once in the dashboard (or with a scoped token), then CI keeps it in
> sync.

## Standards

This is a **Sneat extension** — build it against the shared platform standards:

- **[Sneat extension standards](https://github.com/sneat-co/sneat-libs/blob/main/docs/extension-standards/README.md)**
- **[Frontend UX standards](https://github.com/sneat-co/sneat-specs/blob/main/standards/frontend-ux/README.md)**
- **[Site hosting pattern](https://github.com/sneat-co/backstage/blob/main/spec/features/site-hosting-pattern/README.md)**
