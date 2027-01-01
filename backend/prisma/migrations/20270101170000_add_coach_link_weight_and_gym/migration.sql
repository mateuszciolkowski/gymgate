-- The trainee's consent for the coach to see and change body weight and the default gym (ADR 175). Additive: one column
-- with a constant default, so every existing link stays without that consent. Not synced, so no trigger is needed.
--
-- Rollback:
--   ALTER TABLE "coach_links" DROP COLUMN "sharesWeightAndGym";

ALTER TABLE "coach_links" ADD COLUMN "sharesWeightAndGym" BOOLEAN NOT NULL DEFAULT false;
