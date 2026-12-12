# Phase 11 premium light homepage

## Design decision and recovery

The project owner rejected the Dark Cinematic homepage after visual review and selected a light, photography-focused direction for the next review. The experiment had six modified and two new files. Its source and documentation were saved together in the local stash **Phase 11 backup: rejected Dark Cinematic homepage**, initially `stash@{0}`, with stash object `de9f49479ebc66cb8a4f65fc42f3a01238af8b94`.

After fetching origin, `origin/develop` was verified to include Phase 10 commit `2a5f3a7` and merge `bc61def`. Local `develop` already matched origin under a fast-forward-only update. The working tree was clean before creating `feature/premium-light-ui` from that baseline.

## Design system

| Token group | Homepage foundation |
| --- | --- |
| Colour | White `#FFFFFF`, slate mist `#F8FAFC`, emerald `#047857` and hover `#065F46`, mint `#D1FAE5`, ink `#0F172A`, secondary text `#64748B`, and borders `#E2E8F0`. Control borders use `#7D8B9D` for stronger definition. |
| Type and spacing | Poppins with fluid hero and section headings, a half-rem spacing unit, and a maximum content shell of 80 rem. |
| Surfaces | Consistent medium and large radii, pill controls, subtle ambient shadows, and a distinct raised search surface. |
| Motion | Short state transitions, hero entrance, one-time section reveals, staggered card entrances, a favorite response, image hover zoom, menu opening, and loading skeletons. Animated effects are disabled for reduced motion. |

The existing BODIMA house mark, wordmark and “Find your second home.” tagline are retained. The existing WebP bedroom photograph and demo photos are reused with their [Phase 2 attribution](phase-2.md).

## Component changes

- `App.tsx` and `premium.css` implement the split hero, calls to action, responsive homepage layout, and scoped visual tokens. The search CTA moves keyboard focus to the search form. Both calls to action preserve the current search URL.
- `SiteChrome.tsx` supplies sticky homepage navigation, guest sign-in and sign-up links, a role-aware account disclosure, and a four-column homepage footer. The notification bell keeps its existing provider and unread count. The homepage theme remains scoped to the homepage.
- `SearchForm.tsx`, `ListingResults.tsx`, and `ListingCard.tsx` present the existing search fields, filters, sorting, pagination, and available properties in the new theme. The loading placeholders are decorative, while existing text communicates loading to assistive technology. Real properties receive an **Available** label only from a true API availability value. Demo cards retain their demo label.
- `MarketplaceSections.tsx` explains the live booking and inquiry features and separates tenant and owner benefits. The owner call to action still uses the existing owner route.

Backend logic, API contracts, dependencies, authentication, and database schemas are unchanged.

## Visual follow-up

- Moved the search panel into normal flow below the hero. Its gap measures 36 px at desktop and tablet and 22 px on mobile. The panel uses the same content width as the hero, with its existing controls and spacing before Popular Locations.
- `Site.tsx` applies a 300 ms ease-out fade and 12 px upward entrance to the route content on pathname changes. The navigation and footer sit outside the animation. Query or fragment changes keep the current view mounted and do not restart the entrance. Reduced motion disables it.
- Header links and existing dashboard navigation now use the same emerald and mint active treatment. Admin tabs follow nested routes. Tenant and owner dashboard section tabs follow the URL fragment, including highlights after refresh and Back or Forward navigation.

## Hero typewriter

`HeroTypewriter.tsx` keeps “Find your” fixed and loops only “second home.” The phrase types at 110 ms per character, holds for 2.5 seconds, deletes at 60 ms per character, and pauses for 500 ms before repeating. The first cycle starts after the existing hero entrance. The cursor is two pixels wide and uses the existing emerald token.

All characters stay in the heading's normal text flow. Pending characters are transparent, and the cursor and control are positioned outside text layout, preserving the original wrapping and keeping adjacent content in place. The heading exposes its complete accessible name throughout.

The emerald icon button beside the heading can pause or resume the loop. Pausing shows the complete phrase, removes the cursor, and clears the scheduled timeout. Resuming starts from the complete phrase and returns to the regular hold, deletion, and typing cycle. The native button supports Enter and Space, has a visible focus indicator, and announces the next action. With reduced motion enabled, the full phrase is static and the control is hidden. React cancels timers and detaches the motion preference listener during cleanup. The on-page control addresses the heading's continuous motion under [WCAG 2.2, Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html).

## Verification

The project owner approved the Premium Light design with Emerald Green and White branding and confirmed that **all 8 manual tests passed**. Final verification was performed without further visual changes.

| Check | Result |
| --- | --- |
| Builds and lint | Frontend and backend builds and both ESLint checks passed. |
| Phases 1–10 regressions | Passed in a disposable MongoDB database, including role access, approval, profiles, favorites, bookings, inquiries, messaging, and notifications. Counts and BSON digests for existing database records matched before and after testing. |
| Guest homepage in Chrome | Passed at 1,920 px, 1,440 px, 768 px, 390 px, and 320 px. No horizontal overflow, broken images, or application console errors. Verified sticky navigation, guest registration, keyboard menu dismissal, search focus, loading skeletons, combined filters, rent validation, sorting, pagination, retry, property links, and reduced motion. |
| Signed-in homepage | Verified restored favorite state, removal and re-saving, Saved navigation, account menu, Escape focus return, and the notification panel at 320 px with a test tenant. |
| Contrast | White on emerald measured 5.48:1, secondary text on white 4.76:1 and on slate mist 4.55:1, and the main input border on slate mist 3.32:1. |
| Visual follow-up in Chrome | Measured the search gap and shared alignment at 1,920 px, 1,440 px, 768 px, 390 px, and 320 px. Verified search and detail navigation, one active item per relevant navigation group, dashboard deep links, nested routes, reload, Back and Forward, 300 ms route motion, reduced motion, and no replay for filters or fragments. No horizontal overflow or application console errors. |
| Hero typewriter | Frontend build and lint passed. Chrome verified a full loop at 1,440 px, 768 px, 390 px, and 320 px, including character timing, hold and restart delays, the emerald cursor, original wrapping, stable layout, and the complete accessible name. Changing motion preference live showed the full phrase and stopped the animation. Leaving the homepage produced no console exceptions. |
| Typewriter pause and resume | Chrome passed at 1,440, 768, 390, and 320 px. Verified Tab focus, Enter to pause, Space to resume, accessible action labels, the complete paused heading, timer cancellation, stable geometry, and the resumed loop. Live and initial reduced motion and navigation cleanup passed. Frontend build, lint, `git diff --check`, and the rerun of Phases 1–10 regressions passed. Existing database records matched before and after. |
| Final signed-in regressions | Re-ran Phases 1–10 in a disposable database. Verified favorite removal and re-saving, account and notification menus at 320 px, tenant and owner section links, nested admin tabs, Back and Forward navigation, and pathname-only transitions. Chrome reported no application console errors in these checks. |
| Final built homepage | Chrome preview passed at 1,920, 1,440, 768, 390, and 320 px. Verified hero and search alignment, image decoding, the typewriter loop with stable geometry, the full accessible heading, keyboard focus, reduced motion, search filters and sorting, pagination, skeletons, retry, and scroll reveal. No horizontal overflow or application console errors were observed. |
| Existing data | Before-and-after document counts and BSON digests matched for the configured BODIMA collections and for pre-existing temporary databases. |

### Local performance sample

On an unthrottled, cache-disabled 1,440 px Chrome run against the local production build before the pause control was added, First Contentful Paint was 164 ms, Largest Contentful Paint was 692 ms, and Cumulative Layout Shift was 0.0008. Chrome reported zero long tasks over the sampled load and full typewriter cycle. With the pause control, the built application entry assets were 112.15 kB gzip for JavaScript and 10.32 kB gzip for CSS, excluding fonts and photos. These measurements describe the local test environment. Field performance remains unmeasured.

## Reviewed files

| Scope | Files |
| --- | --- |
| Homepage and design tokens | `frontend/src/App.tsx`, `frontend/src/main.tsx`, `frontend/src/premium.css`, `frontend/src/data/listings.ts`, `frontend/src/components/HeroTypewriter.tsx`, `frontend/src/components/ListingCard.tsx`, `frontend/src/components/ListingResults.tsx`, `frontend/src/components/MarketplaceSections.tsx`, `frontend/src/components/SearchForm.tsx` |
| Shared chrome, transitions, and navigation | `frontend/src/Site.tsx`, `frontend/src/styles.css`, `frontend/src/components/SiteChrome.tsx`, `frontend/src/components/DashboardSectionLink.tsx`, `frontend/src/admin/AdminDashboard.tsx`, `frontend/src/owner/OwnerDashboard.tsx`, `frontend/src/tenant/TenantDashboard.tsx` |
| Documentation | `docs/phase-11.md` |

## Review scope and limitations

The hero photograph is illustrative. Listing cards display their existing uploaded or demo photos. The redesign covers the homepage, its navigation, and its footer. The visual follow-up also applies route motion and active styles to existing navigation across the site. Chrome was used for browser verification.

Accessibility checks covered keyboard behavior, selected contrast pairs, and Chrome's accessibility tree. A full screen-reader and cross-browser audit remains outside this verification.

The full redesign of property details, authentication pages, dashboards, and messaging screens is deferred. Shared route transitions and active navigation styles apply to the existing layouts.

The pre-commit warning review found Codex client logs for a disconnected connection, a terminal account-rate-limit refresh failure or timeout, and a response-stream retry. The previously displayed warning panel was unavailable for exact matching. The two builds, lint checks, and application regression results showed no BODIMA impact. Git for Windows also reports expected LF-to-CRLF working-copy notices under `core.autocrlf=true`. The staged diff passed the whitespace check.

## සිංහල සාරාංශය

අඳුරු සිනමාත්මක මුල් පිටු අත්හදා බැලීම දෘශ්‍ය සමාලෝචනයෙන් පසු ප්‍රතික්ෂේප කරන ලදී. එහි වෙනස්කම් ආරක්ෂිතව Git stash එකක තබා, දහවැනි අදියරේ පදනමෙන් නව ශාඛාවක් නිර්මාණය කර ඇත.

නව මුල් පිටුව සුදු සහ සැහැල්ලු අළු පසුබිම්, එමරල්ඩ් කොළ පැහැති ක්‍රියා බොත්තම් සහ විශාල නවාතැන් ඡායාරූප භාවිත කරයි. BODIMA ලාංඡනය, Poppins අකුරු සහ “Find your second home.” යන පාඨය එලෙසම පවතී. සෙවුම, පෙරහන්, ප්‍රියතම නවාතැන් සහ දැනුම්දීම් පෙර පරිදි ක්‍රියා කරයි. චලන අඩු කිරීමේ උපාංග සැකසුමට ද ගරු කරයි.

සෙවුම් පුවරුව ප්‍රධාන කොටසෙන් පහළට ගෙන ගොස් ඩෙස්ක්ටොප් සහ ටැබ්ලට් තිරවල පික්සල් 36ක පරතරයක් ද ජංගම තිරවල පික්සල් 22ක පරතරයක් ද ලබා දී ඇත. පිටු මාරුවීමේදී අන්තර්ගතය මෘදු ලෙස දිස් වන අතර, සෙවුම් පෙරහන් වෙනස් කිරීමේදී එම චලනය නැවත සිදු නොවේ. දැනට තෝරා ඇති සංචාලන සබැඳිය කොළ පැහැයෙන් පෙන්වයි.

මුල් පිටුවේ “Find your” කොටස ස්ථිරව පෙන්වයි. “second home.” කොටස එමරල්ඩ් කොළ පැහැති කර්සරයක් සමඟ අකුරෙන් අකුර ලියවී, මොහොතක් රැඳී, මැකී නැවත ලියවේ. ඡායාරූපය, බොත්තම් සහ සෙවුම් පුවරුව එම චලනය අතරතුර ස්ථානය වෙනස් නොකරයි. චලනය අඩු කිරීමේ සැකසුම ක්‍රියාත්මක කළ විට සම්පූර්ණ ශීර්ෂ පාඨය ස්ථිරව පෙන්වයි.

ඩෙස්ක්ටොප් සහ ජංගම තිරවල මුල් පිටුව, සෙවුම, නවාතැන් කාඩ්පත් සහ මෙනුව පරීක්ෂා කර ඇත. පසුබිම් පද්ධතියේ නීති, API සහ දත්ත සමුදා වාර්තා වෙනස් කර නැත.

ව්‍යාපෘති හිමිකරු දැනට පවතින සැහැල්ලු සැලසුම දෘශ්‍ය සමාලෝචනයෙන් අනුමත කර ඇත. අවසාන පරීක්ෂාවේදී පෙර අදියර 1–10 ක්‍රියාකාරීත්වය, යතුරුපුවරු සංචාලනය සහ විවිධ තිර පළල නැවත පරීක්ෂා කරන ලදී. දත්ත සමුදා වාර්තා පරීක්ෂාවට පෙර සහ පසු සමාන බව තහවුරු විය.

ශීර්ෂය අසල ඇති එමරල්ඩ් කොළ පැහැති බොත්තමෙන් අකුරු ලියවීම තාවකාලිකව නවතා නැවත ආරම්භ කළ හැකිය. නවත්වන විට සම්පූර්ණ ශීර්ෂය පෙන්වන අතර කර්සරයේ චලනය සහ කාල ගණනය නවතී. යතුරුපුවරුවේ Enter හෝ Space යතුරෙන් බොත්තම ක්‍රියාත්මක කළ හැකිය. චලනය අඩු කිරීමේ සැකසුම ක්‍රියාත්මක කළ විට සම්පූර්ණ ශීර්ෂය ස්ථිරව පෙන්වයි.

ව්‍යාපෘති හිමිකරු කළ අතින් පරීක්ෂණ අටම සාර්ථක විය.
