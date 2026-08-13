# parsglass-deploy
ParsGlass — فروشگاه آنلاین شیشه گوشی | React + Fastify + PostgreSQL

## `template/` — reusable storefront template

`template/` is a self-contained, niche-agnostic e-commerce template on the same
stack (React 19 + TanStack Start/Router + Tailwind v4 · Fastify + Drizzle +
PostgreSQL), intended as the starting point for a second store. It has its own
`package.json`, `server/`, Dockerfiles, `docker-compose.yml` and `.env`, and
does not affect this project — the app in this directory builds exactly as
before.

See [`template/README.md`](template/README.md) for the folder map, local setup,
and the offline Docker deployment flow.
