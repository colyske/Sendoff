# Sendoff · Kenya

[Local showcase](http://127.0.0.1:4195/m/jasper) · [Hosted showcase](https://jasper.sendoff.site)

Jasper is fictional and read-only. Use Create a memorial for a separate page. The Website Manager saves the link name and password. Signing in replaces any previous session. Sessions expire after 12 hours. Recipient changes require the password again. Keep treasurer contact details out of public fields. Legacy prototype pages are read-only. Old committee and finance links confer no manager privileges.

The hosted app uses the Sendoff Supabase database. Run node local.mjs with SENDOFF_KEY unset for isolated preview.db storage. Never deploy that file, .env.local, private launchers or screenshots. Deploy main via Vercel. Run npm ci and npm run build to prepare public assets. Set SENDOFF_OWNER_DIGEST in Production only. Keep the protected Owner launcher private.

## Verification

Run npm test for provider validation, routing and transfer calculations.

## M-Pesa operations

Sendoff reuses the WeddingSite STK Push, STK Query, B2C v1 and Hakikisha patterns with its own return URLs and database. Kenya production uses the existing business app. Keep the six Daraja values in Vercel Production only. The two projects share the business balance, so reconcile provider statements by transaction and conversation reference. Never rotate credentials from one project without coordinating the other.

The Website Manager proposes a treasurer. In Memorials the protected Owner checks family authorization and selects Enable automatic payouts once per recipient. This includes any available balance shown at activation. Existing manual pages require this opt-in. If Safaricom lookup is unavailable, enter the saved number first as +254… and then 07… or 01… and accept the risk notice. This records self-confirmation. Each automatic dispatch checks again. A lookup outage can use the prior approval for the exact same recipient and shortcode. A reported mismatch pauses M-Pesa. Changing the treasurer invalidates approval.

Each verified collection wakes the worker. When a transfer is outstanding, further confirmed funds queue until a successful payout callback. A revision-checked reservation precedes each B2C submission. Sending, Pending and Review block redispatch. Switch to manual payouts leaves collections open. Pause M-Pesa stops new prompts and transfers. Neither action cancels a submitted transfer. Closing fundraising leaves existing payouts active.

The protected daily Vercel job at 02:00 UTC checks pending STK prompts and available balances on automatic pages. Keep CRON_SECRET restricted to Production. Monitor for unresolved items and job timeouts. The worker does not retry uncertain money transfers.

Only the authenticated STK query can confirm a collection. Unpaid pledges earn no fee. The Owner rate defaults to 200 basis points, is frozen on the prompt and is deducted once on confirmation. The platform retains this fee on the business account. The available balance excludes previous transfers including pending and uncertain ones. Whole shillings can be sent per transfer up to KSh 250,000 subject to provider limits. Fractional shillings carry forward. Transfers reserve the estimated registered-user B2C charge from the relevant balance. The daily job also checks Safaricom PDF fingerprints. Review changes in Fees before revising public/tariff.mjs.

Check the ledger or Owner dashboard for pending payments. Verify queries the existing checkout. A timeout, missing dispatch response or mismatched result requires manual reconciliation with the provider statement and original IDs before any correction. Never resend an uncertain transfer. A successful payout needs the secret callback token, both conversation IDs, the expected amount and a unique receipt for this page. Protect callback URLs as secrets and restrict logs.

The private launcher and pilot data must stay outside Git.

Before expanding rollout, add reversal handling, cross-page receipt uniqueness, global abuse controls, a verified recovery process for managers, and routine reconciliation of provider charges. Verify the public network route and TLS after connecting sendoff.site and its wildcard.
