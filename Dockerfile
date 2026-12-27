# Three stages so the shipped image carries no toolchain and no dev dependencies.
# Node pinned to the same version as .node-version and CI — a Next build that passes on one
# Node major and fails on another is a bad way to find out they drifted.
FROM node:26.13.1-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:26.13.1-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# `output: "standalone"` in next.config.ts is what makes the final stage possible.
RUN npm run build

FROM node:26.13.1-alpine
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    TZ=Europe/Berlin
# Next traces exactly the files server.js needs into .next/standalone; static assets and
# public/ are not traced and have to come along separately.
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
# Payload's CLI loads this from disk, not from the bundle. The file is in the image because
# next.config.ts names it in outputFileTracingIncludes; setting the path explicitly means the
# CLI never has to guess, which is one less thing to debug at 3am.
ENV PAYLOAD_CONFIG_PATH=/app/src/payload.config.ts
USER node
EXPOSE 3000
# Migrations first, same shape as c9-tickets: if one fails the container never gets healthy
# and deploy.sh rolls back to PREV. Note this is NOT the ticket shop's mechanism -- that one
# copies a hand-written db/migrate.mjs and plain SQL into this stage. Payload's migrations
# are TypeScript needing the Payload runtime, so instead the runtime arrives via Next's
# standalone trace (the admin route imports payload) and the source files via the explicit
# includes. scripts/migrate.mjs calls what `payload migrate` calls rather than shelling out
# to the CLI, whose own files the trace leaves out — see the comment in that file.
CMD ["sh", "-c", "node scripts/migrate.mjs && exec node server.js"]
