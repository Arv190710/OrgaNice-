# Feed ordering

For You uses the pure TypeScript function in `src/lib/ranking/rankFeed.ts`. It checks audience visibility first, excludes muted sources and expired linked campaigns, then scores each candidate:

`0.30 × affinity + 0.25 × interest + 0.20 × freshness + 0.15 × quality + 0.10 × trust`

Following a source establishes an affinity floor. Interests match declared preferences/skills to content and linked-event tags. Freshness decays over 24 hours for posts or 96 hours for journals/recaps; linked events use time until the event, and campaigns use time until the deadline. Verification contributes only the trust term. A follow or relevant interest can outweigh an unrelated badge.

Quality uses a Wilson lower bound of weighted engagement relative to recorded impressions (save 3, comment 4, reshare 5, react 1, bounded by the impression count). Without real impression data, this term is zero: existing sample counts do not imply an invented exposure count.

Seen items receive a penalty. Re-ranking discourages consecutive authors, tries to avoid three consecutive posts from one source, spaces campaigns where other candidates exist, and brings an upcoming linked event into the first six. These diversity constraints are best effort when the pool contains only one author or campaign content. Every returned item carries a plain-language reason and score terms.

Following is a separate path: explicit user/organization follows only, sorted newest first by persisted timestamp. Connecting with someone or sharing an organization does not silently follow them. Organization posts match the organization follow, even when a personal author ID is retained for ownership.

The current UI runs local v1. Live candidate selection, cursor pagination, per-user impression/interaction storage, tag follows, personalization feedback, and database ranking remain pending in the combined revamp plan. Client filtering is not a production privacy boundary; the live repository must enforce visibility before returning rows.

## Home highlights and topic preferences

`src/lib/ranking/hype.ts` provides a separate deterministic top-five preview combining public posts and events. Posts score `recorded views + 5 × likes + 8 × comments + 10 × shares`; events score `recorded views + 5 × registrations`. Missing/negative/nonfinite counters contribute zero. Ties use views, likes/registrations and then stable item ID. Restricted posts never enter this shared preview, even for their author. Registration counts are labelled accurately, and all activity remains explicitly demo data.

Opening a post permalink or event records one local view per persona and tab session. Rendering the slider, clicking next and reloading an already-opened item do not add views. Liking, commenting, sharing or changing registration updates the relevant stored count and recomputes rankings. The selected item is retained by ID while its rank changes. There is no fake boost action or invented impression denominator.

Topic follows update the current persona's `eventPreferences`, so Settings, Profile and the local feed ranker consume the same saved preference. Global tag queries normalize leading hashes and spaces. Public organization topics also come from associated events/public organization posts; published journals inherit linked-event topics. Hidden profile fields, private post tags and draft journals do not generate search suggestions. Live topic repositories and server-ranked global search remain pending.
