# Create T3 App

This is a [T3 Stack](https://create.t3.gg/) project bootstrapped with `create-t3-app`.

## What's next? How do I make an app with this?

We try to keep this project as simple as possible, so you can start with just the scaffolding we set up for you, and add additional things later when they become necessary.

If you are not familiar with the different technologies used in this project, please refer to the respective docs. If you still are in the wind, please join our [Discord](https://t3.gg/discord) and ask for help.

- [Next.js](https://nextjs.org)
- [NextAuth.js](https://next-auth.js.org)
- [Prisma](https://prisma.io)
- [Drizzle](https://orm.drizzle.team)
- [Tailwind CSS](https://tailwindcss.com)
- [tRPC](https://trpc.io)

## Learn More

To learn more about the [T3 Stack](https://create.t3.gg/), take a look at the following resources:

- [Documentation](https://create.t3.gg/)
- [Learn the T3 Stack](https://create.t3.gg/en/faq#what-learning-resources-are-currently-available) — Check out these awesome tutorials

You can check out the [create-t3-app GitHub repository](https://github.com/t3-oss/create-t3-app) — your feedback and contributions are welcome!

## How do I deploy this?

Follow our deployment guides for [Vercel](https://create.t3.gg/en/deployment/vercel), [Netlify](https://create.t3.gg/en/deployment/netlify) and [Docker](https://create.t3.gg/en/deployment/docker) for more information.

## Deployment

Every push to `main` is linted and built into a Docker image by GitHub Actions (`.github/workflows/ci-cd.yml`) and then sent to the server over SSH, without a registry. The app runs as the container `t3-web`. Caddy serves it at https://funforge.duckdns.org and port 8000 is only open on the server itself. If a new image does not answer, the server switches back to the previous one.

- `deploy/setup-server.sh` prepares a new server once. `deploy/setup-https.sh` then sets up Caddy (`deploy/Caddyfile`).
- The repository secret `DEPLOY_SSH_KEY` holds the private deploy key. That key can only run `deploy/deploy-t3-web`.
- Logs: `sudo docker logs t3-web` on the server.
- Users and events are in Postgres, which runs as the container `db` (`deploy/setup-db.sh`). Only the images are in a private Cloudflare R2 bucket.
- The app reads its settings from `/etc/t3-web.env` on the server (format in `.env.example`, no quotes around values) and only shows a notice until they are set. Changes there take effect with the next deployment.
- Database changes: edit `src/server/db/schema.ts`, run `bunx drizzle-kit generate` and commit the new file in `drizzle/`. The app applies it when it starts.
- After changing files in `deploy/`, install them on the server by hand.

- Sign-in and sign-up run on Zitadel Cloud, which holds the passwords. `ZITADEL_ISSUER` and `ZITADEL_CLIENT_ID` come from the application there (see `.env.example`).

The first admin is set on the server, every further one on the page `/admin`:

```bash
sudo docker exec db psql -U funforge funforge -c "update \"user\" set role = 'admin' where email = 'name@example.com'"
```
