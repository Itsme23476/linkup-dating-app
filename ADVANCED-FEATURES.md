# Linkup — Advanced Features Roadmap

This is the plan for everything *beyond* the core MVP (profile + swipe + chat),
including the **recommendation/ranking system** we flagged for "later." Ordered by
dependency: the backend has to exist before most of this is real.

---

## Prerequisite — Phase 2: Backend & Persistence

Almost every advanced feature needs a real backend. This is the gate.

- **Auth & sign-up** — email/password + Google; persistent sessions.
- **Database (Postgres)** — `profiles`, `photos`, `swipes`, `matches`, `messages`
  (already mirrored by our mock store, so swap-in is clean).
- **Photo storage** — upload to object storage; the new add/delete UI just needs its
  `addPhoto`/`removePhoto` to call upload/delete instead of holding local URIs.
- **Realtime chat** — websockets so messages arrive instantly (replaces the canned
  auto-reply we use now).

---

## Feature 1 — Recommendation / Ranking Engine ⭐ ✅ BUILT

**Status: all 6 stages implemented and verified** in the Supabase backend
(`supabase/migrations/20260619170000_ranking_engine.sql`). `get_deck()` now scores
candidates instead of returning random order:
- Stage 1 hard filters (mutual gender, age range, max distance via haversine, not-swiped, not-blocked via `blocks` table)
- Stage 2 proximity + activity blended score
- Stage 3 reciprocity boost (people who liked you sort to the top)
- Stage 4 ELO `desirability` (updated in the swipe trigger; deck prefers similar tiers)
- Stage 5 collaborative filtering (`recommendations` table + `refresh_recommendations()`, nightly pg_cron)
- Stage 6 learned model (`model_coeffs` + `train_match_model()` logistic regression on swipe history, weekly pg_cron)

Production follow-ups: photo embeddings + a real ML pipeline for Stage 6, and exposing
Stage 1 preference sliders (age/distance) in the app UI.

The original staged plan, for reference:

### Stage 1 — Hard filters (must-haves, not ranking)
Before ranking anything, the candidate pool is filtered by non-negotiables:
- gender preference (mutual), age range, max distance, not-already-swiped, not-blocked.

This alone makes the deck feel relevant. Pure SQL `WHERE` clause.

### Stage 2 — Proximity + activity sort
Order the filtered pool by a simple score:
```
score = w1 * (1 / distance) + w2 * recency_of_last_active
```
Closer + recently-active profiles rise to the top. Cheap, no ML, big quality jump.

### Stage 3 — Reciprocity boost ("they already liked you")
If person B has **already liked you**, surface B near the top — swiping right is an
instant match. This is the single highest-ROI ranking signal (guaranteed matches).
Requires querying incoming likes from the `swipes` table.

### Stage 4 — Desirability score (ELO-style)
Each profile gets a dynamic "desirability" number:
- Getting liked by a *high-desirability* person raises your score more than a like
  from a low one (like chess ELO).
- The deck pairs users of *similar* desirability so matches are balanced and nobody's
  deck is all one extreme.
- Recompute incrementally on each swipe (a background job / DB trigger).

### Stage 5 — Collaborative filtering ("taste matching")
"People who liked the same profiles you did also liked X." Classic recommender:
- Build a user × profile like-matrix.
- Find users with similar swipe patterns (cosine similarity / matrix factorization).
- Recommend who *they* liked that you haven't seen.
- Start as a nightly batch job writing a `recommendations` table; later move online.

### Stage 6 — Learned ranking model (optional, long-term)
Once there's enough swipe data, train a model (gradient-boosted trees or a small neural
net) on features: distance, age gap, shared interests, photo embeddings, activity,
desirability, mutual-friend signals → predict P(match). Serve top-N per request.

> **Why this order matters:** every swipe we log *today* (in the `swipes` table) is the
> exact training data Stages 3–6 need. The data collection is already correct; we're
> just upgrading how we *use* it. We never have to re-architect — each stage swaps the
> `ORDER BY` / scoring step behind one `getDeck()` function.

**Build effort:** Stages 1–3 are a few days each (SQL + queries). Stage 4 is moderate
(scoring job). Stages 5–6 are projects in themselves — do them only once you have
real user volume.

---

## Feature 2 — Swipe mechanics & monetization hooks
- **Rewind / Undo** — bring back the last swiped card (premium in real Tinder).
- **Super Like** — already in the UI (★); make it notify the recipient + rank you higher
  in their deck.
- **Boost** — temporarily multiply your ranking score for 30 min.
- **Daily like limit** — free tier capped; resets daily.

## Feature 3 — Discovery preferences
- Age-range slider, max-distance slider, "show me" gender, global mode.
- These feed directly into Stage 1 hard filters.

## Feature 4 — Safety & trust (important, often skipped)
- **Unmatch / Block / Report** — remove a match, hide a user, flag abuse.
- **Photo verification** — selfie-pose check → verified badge.
- **Content moderation** — auto-screen uploaded photos & first messages.

## Feature 5 — Engagement & retention
- **Push notifications** — new match, new message, "someone liked you."
- **Read receipts & typing indicators** — needs the realtime layer.
- **Onboarding polish** — guided profile setup, prompts ("My ideal Sunday is…").
- **Interests/tags** — shared-interest matching (also a ranking signal).

---

## Suggested order

1. **Phase 2 backend** (auth + DB + storage + realtime) — unblocks everything.
2. **Discovery preferences + Stage 1–3 ranking** — biggest felt-quality jump.
3. **Safety features** (unmatch/block/report) — needed before any real users.
4. **Push notifications** — retention.
5. **Stage 4 desirability**, then **Stage 5 collaborative filtering** — once there's data.
6. **Monetization hooks** (rewind/boost/limits) and **Stage 6 learned model** — last.
