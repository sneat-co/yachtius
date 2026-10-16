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

## Live landing & deployment

**yachtius.com is live** as the canonical Astro landing. `yachtius.app` and
`www.yachtius.app` preserve the requested path and query while redirecting to
the matching `https://yachtius.com` URL via zone-level Cloudflare Redirect Rules
(no Worker code).

This repository's `landings/` directory is the sole deployable source for both
origins. It builds and deploys the assets-only Cloudflare Worker named `yachtius` (no Worker script); Assetus
no longer carries or deploys the former `landings-yachtius/` copy. The future
owner cockpit remains separate from this landing deployment.

## `landings/` — the marketing site (yachtius.com)

A static **Astro** landing site, deployed to **Cloudflare** (Workers static
assets, no Worker script) at the `yachtius.com` root. `yachtius.app` is redirected
to the canonical `.com` origin by a zone Redirect Rule, not by code.

```sh
cd landings
pnpm install
pnpm dev       # local dev server
pnpm build     # static build -> landings/dist
pnpm preview   # preview the static build
```

### Deploy

`landings/wrangler.jsonc` declares the worker (`yachtius`) and attaches
`yachtius.com` + `yachtius.app` as Cloudflare **Custom Domains**. The **Deploy
landing (Cloudflare)** GitHub Action deploys automatically after a push to
`main` that changes `landings/**`; `workflow_dispatch` remains available for an
intentional recovery redeploy. It uses the organization
`CLOUDFLARE_API_TOKEN` secret and `CLOUDFLARE_ACCOUNT_ID` variable. Locally:

```sh
cd landings
pnpm build
pnpm exec wrangler deploy --config wrangler.jsonc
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
