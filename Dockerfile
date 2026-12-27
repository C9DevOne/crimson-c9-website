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
# sharp's native binary dlopens libvips from a SIBLING package at runtime. That is not a
# static import, so Next's tracing cannot see it and copies the .node file without the
# library it needs — ERR_DLOPEN_FAILED: libvips-cpp.so.8.18.3. Copying @img wholesale from
# the build stage brings both halves, matched by version and by libc.
#
# This was broken before this commit and simply never ran: nothing in the container loaded
# the Payload config, so sharp was never dlopened. It would have failed on the first image
# upload instead. src/instrumentation.ts is what turned it into a startup failure, which is
# where a missing native library belongs.
COPY --from=build /app/node_modules/@img ./node_modules/@img
USER node
EXPOSE 3000
# Just the server. Migrations are not a separate command: the Postgres adapter's
# `prodMigrations` applies them while Payload initialises, and src/instrumentation.ts forces
# that initialisation at startup, before the server accepts a single request. A failed
# migration therefore still means the container never gets healthy and deploy.sh rolls back
# to PREV -- same guarantee as a migrate-then-start command, without needing Payload's CLI
# and its dependency tree inside this slim stage. See docs/TRAP_LORE.md.
CMD ["node", "server.js"]
