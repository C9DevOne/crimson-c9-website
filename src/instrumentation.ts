/**
 * Runs once when the server starts, before it accepts any request (Next's `register` hook).
 *
 * Its only job is to initialise Payload eagerly. Payload would otherwise initialise on the
 * first request that needs it, and since the Postgres adapter applies `prodMigrations`
 * during initialisation, the migration would land mid-traffic: the container would already
 * be reporting healthy, the deploy would already count as finished, and a broken migration
 * would show up as a 500 to whoever hit the admin first.
 *
 * Forcing it here restores the guarantee we actually want — a failed migration throws out of
 * `register`, the server never becomes ready, the healthcheck never passes, and deploy.sh
 * rolls the stage back to PREV. Same safety as running the migration as the container's
 * first command, without needing Payload's CLI inside the slim image. See docs/TRAP_LORE.md.
 */
export async function register() {
  // `register` also fires for the edge runtime, which has no database and no Payload.
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  // `prodMigrations` only applies in production, so there is nothing to force in development —
  // and doing it anyway would make `npm run dev` need a database just to show the landing page.
  if (process.env.NODE_ENV !== "production") {
    return;
  }

  const [{ getPayload }, { default: config }] = await Promise.all([
    import("payload"),
    import("@payload-config"),
  ]);

  await getPayload({ config });
}
