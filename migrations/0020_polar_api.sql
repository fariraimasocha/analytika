-- Polar through its API: the owner pastes an Organization Access Token and the site's orders and refunds are
-- pulled on a schedule. A token belongs to one organization, so there is nothing to pick. See src/worker/polar.ts.
ALTER TABLE sites ADD COLUMN polar_api_key TEXT;      -- AES-GCM encrypted with a key derived from SESSION_SECRET; never sent to a browser
ALTER TABLE sites ADD COLUMN polar_api_mode TEXT;     -- 'live' or 'sandbox' (which Polar host the token belongs to)
ALTER TABLE sites ADD COLUMN polar_org_name TEXT;
ALTER TABLE sites ADD COLUMN polar_sync_from INTEGER; -- orders created before this are not pulled
ALTER TABLE sites ADD COLUMN polar_synced_at INTEGER; -- start of the last successful sync
ALTER TABLE sites ADD COLUMN polar_sync_error TEXT;
