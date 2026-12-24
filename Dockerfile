FROM oven/bun:1.3.7-slim AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM node:24-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# "live" or "nas", see next.config.js
ARG VARIANT=live
ENV VARIANT=$VARIANT
RUN npm run build

FROM node:24-slim AS live
WORKDIR /app
ENV NODE_ENV=production PORT=8000 HOSTNAME=0.0.0.0
COPY --from=build /app/public ./public
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
USER node
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:8000/').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "server.js"]

# Built with --target nas --build-arg VARIANT=nas
FROM live AS nas
# The image folder comes from the NAS and belongs to some other user, so the
# start takes it over as root and then gives up all rights.
USER root
CMD ["sh", "-c", "mkdir -p /data/images && chown node:node /data/images && exec setpriv --reuid=node --regid=node --init-groups node server.js"]

# Without --target the image is the live one
FROM live
