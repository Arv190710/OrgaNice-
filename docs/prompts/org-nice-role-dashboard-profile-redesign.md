The key design direction is to make OrgaNice feel like a **community and event discovery platform first, social media platform second**. The dashboard should prioritize useful information, relevant events, organization activity, and discoverability—not large images or oversized promotional banners.

Below is a detailed, copy-ready prompt for **Google Antigravity**. It focuses exclusively on the main page of each user role and the redesigned profile customization experience, while making the interest and tag systems work together as one ecosystem.

# ORG A NICE — COMPLETE ROLE DASHBOARD & PROFILE REDESIGN

## Google Antigravity — Senior Product Designer & Senior Frontend Engineer Master Prompt

---

# 1. YOUR ROLE

Act as a world-class senior product designer, UX architect, social platform specialist, and senior frontend engineer.

Your task is to redesign the main dashboard of every OrgaNice user role and completely rethink the profile customization experience.

This is a redesign of an existing product, not an opportunity to create an unrelated application.

Before making changes:

1. Inspect the existing OrgaNice repository and understand its architecture.
2. Read `DESIGN.md` and all relevant design documentation.
3. Inspect the existing role system, authentication, user profiles, event models, organization models, permissions, and navigation.
4. Identify existing reusable components and services.
5. Understand how events, tags, user interests, organizations, and promoter affiliations currently interact.
6. Preserve working functionality and existing integrations.
7. Identify the correct entry point for each role's main dashboard.

Do not blindly replace existing functionality.

## Repository design, visual comparison, and implementation contract

Before sketching or coding, read the current repository documents and inspect the rendered UI they describe. Read `DESIGN.md` as the current design baseline, then read the relevant sections of `PROJECT.md`, `README.md`, `REVAMP_BLUEPRINT.md`, and applicable `docs/*.md` for current routes, architecture, data state, and feature status. Read `AGENTS.md` for repository workflow constraints. Do not rely on memory, this prompt, old screenshots, or stale plans when current code and current docs provide better evidence.

Use the design system as a reference to assess, not a checklist that automatically decides every visual question. Compare it with this prompt's product goal, current screens, real content, and actual viewport behavior. When they pull in different directions, make a considered design decision: retain the parts that improve the result, adapt the parts that weaken clarity or discovery, and explain the choice briefly. Preserve recognizable OrgaNice identity and working product behavior; do not introduce a new visual system just to be different.

For visual decisions, inspect the existing rendered page at representative desktop and mobile widths when the app can run. Before implementing a large layout change, sketch or describe at least two plausible compositions and compare them against: (1) community/event discovery clarity, (2) information hierarchy and scan speed, (3) the role's primary task, (4) fit with OrgaNice's established identity, (5) responsiveness and accessibility, and (6) implementation fit with existing components. Choose the strongest outcome, not the one that merely copies the existing screen or the one that most literally repeats this prompt. If browser rendering is unavailable, use the current code and design docs as evidence, state that limitation, and make the comparison explicit rather than claiming a visual check.

The current `DESIGN.md` offers a warm off-white canvas, semantic emerald, high-contrast charcoal text and slate metadata, system-sans typography, restrained radii/borders/shadows, lucide icons, local image fallbacks, functional reduced-motion-aware interactions, and varied editorial composition. Treat these as useful starting points and evaluate how well each applies to this scope. In particular, `DESIGN.md` gives event posters prominent 16:9 or 4:3 treatment, while this prompt asks for event-first information clarity. Resolve that tension through a visually balanced, scannable card composition: neither assume large posters always win nor force tiny images or a fixed 20–25% ratio. Look at actual content density and viewport size, then explain why the chosen balance works.

Treat the repository as the product, not a greenfield mockup. Confirm actual routes and role entry points before choosing files; map the requested public homepage/dashboard concepts onto existing routes rather than creating duplicate pages. Reuse components and tokens when they improve the result, and change them when the comparison shows a real product need. Preserve current working behavior and the shell/layout unless the requested scope justifies a targeted change. `PROJECT.md` describes browser-local demo state as the default and hosted/live integration as incomplete; never claim Supabase or another backend is active just because credentials or schema files exist. Implement against the real current path and label demo-only behavior accurately.

Use a short evidence-based plan before editing: list relevant design guidance, current files/routes/components, behavior to preserve, visual alternatives considered, and any prompt-versus-repository conflicts. Then implement the strongest coherent direction. Do not add duplicate data models, placeholder functionality, fake metrics, unsupported recommendation explanations, or controls that appear actionable but are not wired. When data or permissions do not support a requested feature, show a truthful supported state and report the limitation instead of fabricating it. After implementation, inspect the rendered result against the chosen criteria and refine obvious visual mismatches; report what you checked and any remaining limitation.

The goal is to substantially improve the product's visual identity, information architecture, usability, and discovery experience while maintaining compatibility with the existing system.

**Important scope restriction:**

Only redesign these areas:

- Public homepage.
- General User main dashboard.
- Organization main dashboard.
- Promoter main dashboard.
- Profile customization and interest management experience.

Do not redesign unrelated pages, messaging, authentication, event detail pages, or other application sections unless a small shared component must be updated to support the new experience.

Do not create an entirely new design system unnecessarily.

---

# 2. PRODUCT VISION

OrgaNice is a community-driven platform that connects people, organizations, events, and promoters.

It should feel like a combination of:

- A modern community discovery platform.
- An event discovery engine.
- A social network.
- An organization networking platform.
- A collaboration ecosystem.

However, OrgaNice must have its own recognizable identity.

The product should prioritize helping users discover relevant opportunities and communities rather than encouraging endless scrolling.

## Core product principles

1. Relevance over volume.
2. Information over decoration.
3. Discovery over endless scrolling.
4. Communities over individual popularity.
5. Clear organization and personal identity.
6. Meaningful connections between interests, tags, events, and organizations.
7. Flexible user identities that can support multiple roles.

The experience should feel modern, polished, approachable, and information-rich.

---

# 3. DESIGN DIRECTION

Follow the existing OrgaNice brand direction.

## Color palette

- Main background: #F9FAF8
- Surface: #FFFFFF
- Primary: #064E3B
- Active emerald: #059669
- Primary text: charcoal / near-black.
- Secondary text: restrained neutral gray.
- Accent: muted sage.
- Borders: subtle cool gray-green.

Use these colors consistently.

## Visual characteristics

The interface should have:

- Generous but practical spacing.
- Strong typography hierarchy.
- Crisp and subtle borders.
- Clean, structured cards.
- Clearly separated content sections.
- Restrained corner rounding.
- Small, meaningful icons.
- Excellent contrast.
- Consistent alignment.
- Comfortable reading widths.

Avoid:

- Generic purple or blue gradients.
- Glassmorphism.
- Excessive floating elements.
- Decorative floating pills.
- Oversized illustrations.
- Excessive whitespace.
- Giant event thumbnails.
- Excessive shadows.
- Tiny text.
- Fake testimonials.
- Invented ratings or statistics.
- Unnecessary dashboard widgets.

## Design inspiration

Use the visual language of contemporary 2026 social platforms, especially their content hierarchy, readability, and navigation patterns.

However, OrgaNice should feel more editorial and community-oriented.

The overall interface should feel like a well-designed digital community publication rather than an enterprise administration dashboard.

---

# 4. MOST IMPORTANT DESIGN RULE: INFORMATION-FIRST EVENT DISCOVERY

This is the most important visual and functional change.

The event dashboard must not look like an undifferentiated social media feed; use a deliberate editorial composition that supports event discovery.

Choose an event card that makes the event useful at a glance while balancing its poster and key facts. Compare poster-led and information-led treatments in the actual page context; neither a tiny thumbnail nor a dominant image is the default.

The event's usefulness must be immediately understandable without opening its detail page.

## Event card layout

Create a horizontal, information-first event card.

Suggested desktop proportions:

- Event poster: assess the prominent 16:9 or 4:3 treatment in `DESIGN.md` against the information needs of this screen.
- Event information: group title, date, location, organizer, tags, and actions for fast scanning; choose the balance from visual evidence, not a fixed ratio.

The poster should support discovery without obscuring event details; use the strongest balance for the actual content and viewport.

The information section should contain:

1. Event title.
2. Organization name and identity.
3. Event date.
4. Starting and ending time.
5. Location.
6. Short event description.
7. Relevant tags.
8. Event category.
9. Registration status.
10. Availability or remaining capacity, when supported by actual data.
11. Save event action.
12. View event or registration action.

Example:

[ SMALL EVENT IMAGE ] | Green City Run 2026\
\| Organized by GreenFuture\
\| December 28, 2026 · 07:00 AM\
\| Monas, Central Jakarta\
|\
\| A community running event focused\
\| on promoting sustainable urban living.\
|\
\| #Running #Environment #Community\
|\
\| [View event] [Save]

Use clear information grouping.

The card should be scannable in approximately two seconds.

## Event image behavior

Images should:

- Maintain consistent aspect ratios.
- Use controlled cropping.
- Never overpower the information.
- Have appropriate fallback states.
- Be responsive.
- Avoid unnecessary decorative overlays.

On mobile, adapt poster and event details to the available width; keep the composition readable and touch-friendly, and check whether the desktop image balance still works at this size.

If the viewport is extremely narrow, the image may move above the information, but must remain relatively small.

## Visual hierarchy

Prioritize:

1. Event title.
2. Date and location.
3. Organization identity.
4. Description.
5. Tags.
6. Actions.

Do not make decorative photography the dominant element.

---

# 5. PUBLIC HOMEPAGE

Redesign the public homepage as an entry point into the OrgaNice ecosystem.

## Header

Include:

- OrgaNice logo.
- Discover.
- Events.
- Organizations.
- Search.
- Sign in.
- Create account.

Maintain a clean horizontal navigation.

## Hero section

Headline:

"Find Your Community. Discover What's Happening."

Supporting text:

"Discover meaningful events, connect with organizations, and find opportunities that match your interests."

Include a prominent search experience.

Users should be able to search for:

- Events.
- Organizations.
- Topics.
- Tags.
- Locations.

Provide a clear discovery action.

Avoid a massive decorative hero image.

Use a balanced editorial layout with a strong headline and a restrained supporting visual.

## Trending events section

Create a section called:

"Trending Events"

Show events based on actual available event activity and popularity signals.

Each event card should use the information-first design established above.

Include:

- Trending indicator.
- Event information.
- Organization.
- Date and location.
- Tags.
- View event action.

Do not invent popularity numbers.

## Popular communities

Display organizations that users may want to discover.

Include:

- Organization logo.
- Organization name.
- Description.
- Category.
- Verification status, if verified.
- Member count, if available.
- Visit organization action.

## Explore by interest

Create a tag-based discovery section.

Examples:

- Environment.
- Education.
- Technology.
- Sports.
- Social Impact.
- Arts & Culture.
- Entrepreneurship.
- Volunteering.
- Animal Welfare.
- Community Development.

Selecting a tag should open relevant events and organizations.

Do not make this section a decorative collection of buttons. It must connect to the actual discovery system.

---

# 6. GENERAL USER DASHBOARD

This is the primary signed-in experience for normal users.

The dashboard should be centered around personalized event discovery.

## Desktop layout

Use a three-column structure.

### Left sidebar — Navigation and identity

Include:

- User avatar.
- General User identity.
- Home.
- Explore.
- Events.
- Organizations.
- Saved.
- My Activity.
- Profile.

Add a compact interest summary.

For example:

Your interests:

- Environment
- Technology
- Volunteering
- Sports

Include an Edit Interests action that links directly to profile customization.

Show a discreet verification entry point.

Personal verification must remain independent from organization verification.

### Center column — Personalized discovery

This is the most important part of the dashboard.

At the top:

"Good evening, [User Name]"

Supporting text:

"Here are events worth exploring based on your interests."

Add a search field that searches events, organizations, and tags.

## Personalized event discovery

Create the following content sections:

### A. Trending for You

This is the primary dashboard section.

Show events that are trending among the user's selected interests.

Examples:

- Green City Run 2026.
- Jakarta Volunteer Weekend.
- Youth Innovation Forum.
- Sustainable Campus Workshop.

The actual content must come from the event system.

Each event should follow the information-first card design.

### B. Popular in Your Interests

Show events related to the user's selected tags.

For example:

User interests:\
Environment, Technology, Volunteering.

Recommended events:

- Urban Tree Planting Initiative.
- Community Recycling Workshop.
- Sustainable Technology Exhibition.

### C. Upcoming in Your Area

Show relevant events based on location preferences.

Location must be configurable.

### D. Recently Added

Show recently published events that match the user's interests.

### E. Discover Something New

Occasionally introduce relevant events from outside the user's current interests.

This helps users discover new communities instead of creating an overly restrictive recommendation bubble.

Clearly distinguish these recommendations from interest-based recommendations.

## Feed controls

Add compact discovery filters:

- For You.
- Trending.
- Following.
- Latest.

Include a tag filter control.

Users should be able to select multiple tags.

Provide sorting options when useful:

- Relevance.
- Trending.
- Newest.
- Upcoming.

Do not overload the dashboard with unnecessary filters.

### Right column — Supporting information

Include:

- Upcoming events.
- Organizations you follow.
- Suggested organizations.
- Recently active communities.

Keep these sections compact.

Avoid turning the right column into another primary feed.

## Social activity

Allow users to see relevant posts from organizations and communities.

However, event discovery should remain the primary experience.

Social posts should not visually overpower event listings.

## Role awareness

A General User may also hold organization roles or have a Promoter affiliation.

Do not force users to switch personas to access capabilities they already have.

Keep General User as their personal account identity.

Show additional affiliations contextually.

Organization-only capabilities must remain gated.

Provide clear actions such as:

- Join organization.
- Request access.
- Become a promoter.

Never display an action as available if the user's permissions do not allow it.

---

# 7. ORGANIZATION DASHBOARD

This is the main dashboard for organization accounts and organization leaders.

The experience should combine community management with event publishing and organization discovery.

Do not make it look like a generic analytics dashboard.

## Desktop layout

Use a structured layout with:

- Organization identity and navigation.
- Main activity and event sections.
- Compact management and activity sidebar.

## Organization header

Display:

- Organization logo.
- Organization name.
- Verification status, when verified.
- Organization category.
- Short mission statement.
- Location.
- Member count.
- Recruitment status.

Provide actions:

- View public profile.
- Edit organization.
- Invite members.
- Create event.
- Create post.

## Main dashboard sections

### A. Organization Overview

Show a concise overview of the organization's current activity.

Include:

- Upcoming events.
- Recent posts.
- Recent member activity.
- Recruitment status.

### B. Organization Events

This should be one of the primary sections.

Show the organization's upcoming events using the same compact information-first event cards.

Include:

- Event title.
- Date and time.
- Location.
- Tags.
- Registration status.
- Publication status.

Provide a clear Create Event action.

### C. Community Activity

Show recent posts, announcements, and relevant interactions.

Use a familiar social feed layout.

### D. Member Overview

Show a compact member preview.

Include:

- Member avatars.
- Names.
- Organization roles.
- Member status.

Provide Manage Members.

### E. Organization Management

Make management features accessible according to the existing role and permission system.

Use a clearly separated management section.

Include:

- Manage members.
- Manage roles and permissions.
- Edit organization.
- Publish events and posts.
- View finance.

Finance access must remain restricted to authorized roles.

## Role and permission interface

Preserve the existing organization role model.

Show permission controls with explicit labels.

Do not use vague switches such as "Advanced access."

Every permission must explain what it allows.

Examples:

- Manage Members — Add, remove, and manage organization members.
- Manage Roles — Assign roles and modify permissions.
- Edit Organization — Modify organization information.
- Publish Events — Create and publish organization events.
- Publish Posts — Publish announcements and community updates.
- View Finance — Access financial information.

Keep member-facing and leader-only functionality visually distinct.

---

# 8. PROMOTER DASHBOARD

The Promoter dashboard is designed for people and organizations involved in promoting events and collaborating with other communities.

It should feel like an opportunity discovery and collaboration workspace.

## Header identity

Display the user's identity and Promoter affiliation.

Example:

GreenFuture Promotions\
Promoter

The Promoter label must be visually distinguishable from organization verification.

Do not confuse promoter affiliation with personal verification.

## Main dashboard

### A. Opportunity Discovery

This is the primary section.

Show available opportunities from organizations looking for promotional partners.

Examples:

- Earth Day Community Campaign.
- Sustainable Campus Program.
- Jakarta Youth Festival.
- Community Charity Run.

Each opportunity card should contain:

- Opportunity title.
- Organization name.
- Organization logo.
- Short description.
- Campaign objectives.
- Expected promotional contribution.
- Relevant tags.
- Deadline, when available.
- Collaboration status.

Provide a clear:

"Request Collaboration"

action.

### B. Collaboration Requests

Show requests and their current statuses.

Supported states:

- Pending.
- Accepted.
- Declined.
- Withdrawn.

Each request should display:

- Requesting organization.
- Request date.
- Opportunity.
- Current status.
- Relevant actions.

Make statuses visually distinct.

### C. Promotion Organization

Provide two prominent options:

1. Create a Promotion Organization.
2. Join an Existing Promotion Organization.

Show existing affiliation when available.

Allow a promoter to discover organizations that accept new members.

### D. My Campaigns

Display current promotional collaborations.

Include:

- Campaign name.
- Partner organization.
- Status.
- Campaign period.
- Related event.
- Relevant tags.

Do not fabricate campaign performance metrics.

Only display analytics supported by actual data.

---

# 9. THE ORG A NICE TAG SYSTEM

This is a major product feature.

Build a unified tag ecosystem that connects:

- Events.
- User interests.
- Organizations.
- Posts.
- Search.
- Recommendations.
- Promoter opportunities.

Tags must be functional data entities, not merely decorative labels.

## 9.1 User-created event tags

When an organization creates an event, the event publisher must be able to create and assign tags.

Example:

Event:\
Green City Run 2026

Tags:

- Running
- Environment
- Sustainability
- Community
- Jakarta

Provide a tag input with:

- Search existing tags.
- Select suggested tags.
- Create a new tag.
- Remove selected tags.
- Preview selected tags.

When a user types a tag that does not exist, provide:

"Create new tag: #UrbanGardening"

Do not automatically create duplicate tags.

Normalize tags by:

- Lowercase canonical identifiers.
- Consistent spacing.
- Case-insensitive matching.
- Duplicate prevention.

Preserve a readable display name.

## 9.2 Tag discovery

Every tag must be clickable.

Clicking a tag opens a discovery result view showing:

- Events with that tag.
- Organizations associated with that tag.
- Posts using that tag.
- Related tags.

Example:

\#Environment

Related events:

- Green City Run.
- Jakarta Tree Planting.
- Urban Recycling Workshop.

Related organizations:

- GreenFuture Community.
- EarthAction Indonesia.

Related tags:

- Sustainability.
- Volunteering.
- Climate Action.

Prioritize events in the results.

## 9.3 Related tags

Create a lightweight relationship between tags.

For example:

Environment:

- Sustainability.
- Climate Action.
- Recycling.
- Urban Gardening.
- Conservation.

Technology:

- AI.
- Programming.
- Robotics.
- Innovation.
- Startups.

Related tags should improve discovery without automatically changing the user's saved interests.

## 9.4 Tag popularity

Support trending tags based on real platform activity.

Potential signals:

- Number of published events.
- Number of event interactions.
- Recent growth.
- Number of organizations using the tag.
- Search activity, if tracked appropriately.

Do not invent trending data.

Do not make tags trend solely because they were created recently.

## 9.5 Tag recommendations

When a user follows an organization or interacts with events, the platform may suggest related tags.

However:

- Never silently modify the user's interests.
- Never automatically subscribe the user to tags.
- Always let the user accept or dismiss recommendations.

## 9.6 Tag management

Create a centralized tag management system.

Avoid uncontrolled duplication.

If two tags represent the same concept, support an administrative merge mechanism.

Preserve historical event associations when tags are merged.

---

# 10. PERSONALIZED INTEREST SYSTEM

The user's interests must be customizable from the profile.

This system must connect directly to the tag ecosystem.

The interests selected by the user determine the relevance of event recommendations.

## Interest categories

Provide suggested categories such as:

- Environment.
- Education.
- Technology.
- Sports.
- Social Impact.
- Arts & Culture.
- Volunteering.
- Entrepreneurship.
- Health & Wellness.
- Animal Welfare.
- Community Development.
- Science.
- Music.
- Gaming.

Users should also be able to select specific tags.

For example:

Category:\
Environment

Specific interests:

- Sustainability.
- Recycling.
- Urban Gardening.
- Climate Action.

Do not limit users to predefined categories.

They must be able to follow user-created tags.

## Interest selection experience

Create an interactive selection interface.

Users should be able to:

- Search interests.
- Browse categories.
- Select multiple interests.
- Follow individual tags.
- Remove interests.
- Discover related tags.
- Preview their selected interests.

Use a searchable multi-select system.

Avoid an endless grid of decorative tag buttons.

Organize the selection interface into clear sections.

## Interest priority

Allow users to mark interests as:

- Primary.
- Secondary.

Primary interests should have stronger influence on recommendations.

Secondary interests should still contribute to discovery.

Do not introduce complicated numerical weighting controls unless the existing architecture supports them.

## Interest-based recommendations

The recommendation system should use:

1. Selected interests.
2. Followed tags.
3. Event date and availability.
4. User's preferred location.
5. Followed organizations.
6. Recent event interactions.
7. Explicitly selected discovery filters.

Use explainable recommendation labels.

Examples:

- Because you follow #Environment.
- Popular in #Technology.
- Related to your interest in #Volunteering.
- New event from an organization you follow.

Avoid making unsupported claims about why an event was recommended.

## Important behavior

Changing interests in the profile must update the dashboard recommendations.

The connection must be real.

Do not create a static profile mockup where selecting tags has no effect on the dashboard.

Persist interest selections using the existing backend and data model.

---

# 11. COMPLETE PROFILE CUSTOMIZATION REDESIGN

Redesign the profile experience to feel like a modern personal identity and preference center.

It should not look like a basic settings form.

The profile should combine personal identity, interests, affiliations, and privacy preferences.

## Profile page structure

Create a clean profile customization layout.

Use a left-side settings navigation on desktop and an appropriate compact mobile navigation.

### Section 1 — Personal Information

Allow users to edit:

- Profile photo.
- Cover image, if supported.
- Display name.
- Username.
- Bio.
- Location.
- Personal website or social links.

Include a live profile preview.

Make the profile preview realistic and consistent with the rest of OrgaNice.

### Section 2 — Interests & Tags

This is one of the most important sections.

Design a dedicated interest management experience.

Include:

- Search interests.
- Browse categories.
- Followed tags.
- Primary interests.
- Secondary interests.
- Suggested tags.
- Remove interest.
- Add custom tag interest.

Use compact tag components with clear selection states.

Include a small explanation:

"Your interests help OrgaNice discover events and communities that are relevant to you."

Provide Save Changes.

Changes must update the personalized dashboard.

### Section 3 — Affiliations & Roles

Show all identities associated with the account.

A person may simultaneously be:

- A General User.
- An organization member.
- An organization leader.
- A Promoter.
- A member of multiple organizations.

Do not force a single-role identity model.

Show affiliations as separate entries.

Example:

Personal Account\
General User

Organization Affiliations:

- GreenFuture Community — Member.
- Tech Innovators Club — Leader.

Promoter Affiliations:

- GreenFuture Promotions — Promoter.

Each affiliation should have its own status and management actions.

The user must be able to remain a General User while holding other roles.

### Section 4 — Verification

Make personal verification independent from organization verification.

Display personal verification status:

- Not verified.
- Verification pending.
- Verified.
- Verification rejected, if supported.

Provide a clear verification entry point.

A verified organization does not automatically make its members personally verified.

Never infer personal verification from organization membership.

Use a small emerald check beside an approved person's name.

### Section 5 — Privacy & Discovery

Allow users to configure:

- Profile visibility.
- Whether other users can discover their profile.
- Whether their followed interests are public.
- Whether their organization affiliations are visible.
- Notification preferences for followed tags and interests.

Respect the existing privacy and permission architecture.

### Section 6 — Account Preferences

Include relevant existing account settings.

Do not unnecessarily duplicate the entire application settings system.

---

# 12. VISUAL DESIGN FOR PROFILE CUSTOMIZATION

The profile page needs a distinctive visual treatment.

## Desktop layout

Use a two-column layout.

Left:

- Settings navigation.
- Profile identity summary.

Right:

- Active customization section.

At the top of the main area, show a profile preview card.

Below it, show clearly separated editable sections.

## Profile preview card

Display:

- Profile avatar.
- Display name.
- Username.
- Bio.
- Location.
- Personal verification badge, if verified.
- Followed interests.
- Organization affiliations.

Keep it compact.

Do not make the preview occupy half the screen.

## Interest management visual

Create an editorial-style interest editor.

Example:

YOUR INTERESTS

Primary interests:\
[Environment ×] [Technology ×] [Volunteering ×]

Secondary interests:\
[Sports ×] [Arts & Culture ×]

Discover more:\
Search interests...

Suggested tags:\
\#Sustainability\
\#UrbanGardening\
\#ClimateAction\
\#CommunityBuilding

Add an interactive preview of how the interests influence event discovery.

For example:

"Your interests currently connect you to events in Environment, Technology, and Volunteering."

The preview must reflect actual selections.

## Interaction details

- Smooth selection states.
- Clear selected and unselected styles.
- Searchable tags.
- Keyboard-accessible controls.
- Touch-friendly mobile controls.
- Explicit save feedback.
- Unsaved changes warning when navigating away.

Avoid unnecessary animations.

---

# 13. MULTIPLE ROLE SUPPORT

This requirement is essential.

OrgaNice must support layered identities.

A person can be:

- A General User.
- A member of an organization.
- A leader in another organization.
- A Promoter.
- A member of a promotion organization.

All simultaneously.

Do not treat these as mutually exclusive account types.

## Interface behavior

The General User dashboard remains their personal discovery dashboard.

Organization management capabilities appear only when the person has the required organization permissions.

Promoter capabilities appear when the person has an active Promoter affiliation.

Provide contextual navigation or a role/workspace switcher if needed.

However, do not make users unnecessarily switch their entire account identity.

Keep the interface understandable.

---

# 14. MOBILE RESPONSIVENESS

Every redesigned screen must have a complete mobile layout.

Do not simply shrink desktop designs.

## Mobile requirements

- Compact top navigation.
- Search accessible from the header.
- One-column primary content.
- Information-first event cards.
- Bottom navigation.
- Minimum 44px touch targets.
- Readable typography.
- Compact organization identity.
- Expandable management sections.
- Searchable interest selection.
- No horizontal overflow.
- No tiny metadata.
- No unnecessarily nested scrolling.

## Mobile General User navigation

Use a bottom navigation with:

- Home.
- Explore.
- Events.
- Organizations.
- Profile.

## Mobile Organization dashboard

Prioritize:

- Organization identity.
- Upcoming events.
- Organization activity.
- Management shortcuts.

Put role permissions inside expandable sections.

## Mobile Promoter dashboard

Prioritize:

- Opportunities.
- Collaboration requests.
- Promotion organization.
- Current campaigns.

## Mobile Profile

Use a compact section navigation.

Interest selection should remain easy to use with touch.

---

# 15. FUNCTIONAL REQUIREMENTS

This must not become a static visual redesign.

All new interactions must connect to actual application data wherever the existing architecture supports them.

Implement:

1. Personalized trending event discovery.
2. Interest-based event filtering.
3. User-created tags.
4. Tag search.
5. Tag-based event discovery.
6. Related tags.
7. Interest management.
8. Persistent profile preferences.
9. Role-aware dashboard content.
10. Organization permission-aware controls.
11. Promoter collaboration status.
12. Responsive navigation.

## Recommendation fallback

If the platform has insufficient personalization data:

- Display globally trending events.
- Display recently published events.
- Display location-based events when location preferences exist.
- Encourage users to customize their interests.

Never display an empty dashboard simply because the user has not selected interests.

## Data integrity

Reuse existing models whenever possible.

If new data structures are required, keep them consistent with the existing architecture.

Suggested conceptual relationships:

User

- Personal profile.
- Interest preferences.
- Followed tags.
- Role affiliations.
- Verification status.

Tag

- ID.
- Name.
- Slug.
- Description.
- Category.
- Created by.
- Related tags.

Event

- ID.
- Title.
- Description.
- Organization.
- Date.
- Location.
- Tags.
- Publication status.

UserInterest

- User ID.
- Tag ID.
- Priority.
- Created at.

EventTag

- Event ID.
- Tag ID.

Do not introduce duplicate models if equivalent structures already exist.

Validate all user-created tags on the backend.

Do not rely solely on frontend filtering for permissions or access control.

---

# 16. VISUAL QUALITY AND IMPLEMENTATION EXPECTATIONS

Work to a high professional standard.

Do not settle for a basic dashboard with generic cards.

Every page should have:

- Consistent visual hierarchy.
- Thoughtful content density.
- Clear spacing.
- Polished interaction states.
- Realistic fictional sample content where demo data is needed.
- Consistent navigation.
- Proper empty states.
- Loading states.
- Error states.
- Responsive behavior.

Use realistic Indonesian community and event examples where appropriate.

Examples:

Organizations:

- GreenFuture Community.
- Tech Innovators Club.
- Ruang Baca Mentari.
- EarthAction Indonesia.

Events:

- Green City Run 2026.
- Jakarta Volunteer Weekend.
- Sustainable Campus Workshop.
- Youth Innovation Forum.

People:

- Rina Tan.
- Dimas Pratama.
- Samantha Lee.

Keep all sample content consistent across related screens.

Do not invent actual platform metrics.

---

# 17. EXECUTION WORKFLOW

Follow this order.

### Phase 1 — Repository analysis

Inspect:

- Existing routes.
- Components.
- Design tokens.
- Role system.
- Profile data.
- Interest system.
- Tag system.
- Event system.
- Organization system.
- Promoter system.

Identify which features already exist.

### Phase 2 — Design foundation

Establish shared components for:

- Navigation.
- Event cards.
- Organization cards.
- Tags.
- User identity.
- Role labels.
- Verification indicators.
- Profile preview.
- Search.
- Discovery filters.

### Phase 3 — Main dashboards

Implement:

1. Public homepage.
2. General User dashboard.
3. Organization dashboard.
4. Promoter dashboard.

### Phase 4 — Tag and interest ecosystem

Implement the relationships between:

- User interests.
- User-followed tags.
- Event tags.
- Organization categories.
- Search.
- Personalized recommendations.

### Phase 5 — Profile customization

Implement the redesigned profile and interest editor.

Ensure changes persist and influence recommendations.

### Phase 6 — Responsive refinement

Test all redesigned pages on:

- Large desktop.
- Standard laptop.
- Tablet.
- Mobile.

### Phase 7 — Quality assurance

Verify:

- Role permissions.
- Personal verification logic.
- Organization verification logic.
- Tag creation.
- Duplicate tag prevention.
- Interest persistence.
- Event filtering.
- Recommendation behavior.
- Mobile navigation.
- Empty and loading states.

---

# 18. FINAL DESIGN ACCEPTANCE CRITERIA

The redesign is successful only if:

1. The visual appearance follows the current repository `DESIGN.md` and existing product patterns.
2. Event cards prioritize information rather than imagery.
3. The General User dashboard feels personalized and useful.
4. Trending events are relevant to the user's interests.
5. Users can customize interests directly from their profiles.
6. Interest preferences actually affect event recommendations.
7. Users can create tags when publishing events.
8. Clicking a tag discovers other events with the same tag.
9. Organizations have a useful management-oriented homepage.
10. Promoters have a useful opportunity and collaboration homepage.
11. Multiple roles can coexist on one account.
12. Personal verification remains independent from organization verification.
13. Desktop and mobile experiences are both polished.
14. Existing application functionality remains intact.

**Final instruction:**

Prioritize product quality over implementation speed.

Do not create a superficial visual refresh.

Think through the entire experience as a senior product designer before implementing it.

The final result should make OrgaNice feel like a mature, modern, community-driven social discovery platform where people can effortlessly find events, organizations, and opportunities that genuinely match their interests.

## **My additional design recommendations**

There are three decisions I would strongly recommend keeping throughout development:

**1. Make tags the foundation of discovery, not just hashtags.**

A tag should connect an event to a person's interests, other events, organizations, and search results. This gives OrgaNice a meaningful discovery ecosystem instead of just another hashtag feature.

**2. Make the event card information-dense but readable.**

Keep event information easy to compare without opening every event. Decide how prominent the poster should be from visual inspection of the page, content, and viewport; do not hard-code an image-to-information percentage.

**3. Separate personalization from trending popularity.**

A useful distinction:

| Discovery section         | What it means                                    |
| ------------------------- | ------------------------------------------------ |
| Trending for You          | Popular events matching interests                |
| Popular in Your Interests | Relevant events regardless of overall popularity |
| Upcoming Near You         | Location-based events                            |
| Discover Something New    | Events outside current interests                 |
| Latest                    | Recently published events                        |

This prevents the recommendation system from becoming repetitive.

**One particularly important implementation detail:** don't make the tag system and interest system two separate databases or disconnected features. A user's interest should reference the same canonical tag used by event publishers. That single decision will make search, recommendations, and discovery much easier to maintain.