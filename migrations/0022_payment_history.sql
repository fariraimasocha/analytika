-- Import a payment provider's whole history, not only payments after connecting (history.ts).
-- *_history_before: older payments are still to import up to this time (ms). NULL = not started, 0 = all imported.
ALTER TABLE sites ADD COLUMN dodo_history_before INTEGER;
ALTER TABLE sites ADD COLUMN polar_history_before INTEGER;

-- Stripe through its API (stripe.ts), next to the webhook.
ALTER TABLE sites ADD COLUMN stripe_api_key TEXT; -- encrypted
ALTER TABLE sites ADD COLUMN stripe_api_mode TEXT; -- live | test
ALTER TABLE sites ADD COLUMN stripe_account_name TEXT;
ALTER TABLE sites ADD COLUMN stripe_synced_at INTEGER;
ALTER TABLE sites ADD COLUMN stripe_sync_error TEXT;
ALTER TABLE sites ADD COLUMN stripe_history_before INTEGER;
