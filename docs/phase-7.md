# Phase 7 advanced search and filters

## Implementation

1. Verified that `origin/develop` included the Phase 6 admin dashboard and created `feature/advanced-search` from the fast-forwarded branch.
2. Moved query validation into `backend/src/public-search.ts` and used a shared public visibility predicate for the list, detail, photos, and amenity options. The predicate requires `published` (approved) and available.
3. Added MongoDB indexes for text search, rent sorting, newest sorting, and amenity options. Startup waits for the property model indexes. Index creation requires no property record migration.
4. Added URL serialization in `frontend/src/data/search.ts`, expandable filters in `SearchForm`, and result counts, sorting, and pagination in `ListingResults`. The search URL restores the selected filters and current page on reload and browser navigation. The Saved view filters the current page.

## Public API

`GET /api/properties` without `page` or `limit` keeps its array response. Sending either pagination parameter returns `{ items, total, page, limit, totalPages }`. An empty result returns HTTP 200 with an empty `items` array. Legacy requests retain creation order unless they specify sorting. Paged searches default to newest.

| Query parameter | Behavior |
| --- | --- |
| `q` | Case-insensitive word or phrase in a property title, location, or nearby university name. Multiword searches match a phrase in one field. |
| `location` | Exact case-insensitive location |
| `minRent`, `maxRent` | Inclusive whole LKR amounts. Minimum can be zero and maximum must be positive. |
| `budget` | Legacy upper rent bound. If both upper bounds are passed, the lower one applies. |
| `roomType`, `genderPreference` | Existing options and eligibility behavior. A restricted preference also matches listings accepting any gender. |
| `amenities` | Repeat the parameter for each selection, up to ten. Every selected amenity must match a case-insensitive literal value. |
| `sort` | `newest`, `price-low`, or `price-high`, with a stable ID tie-breaker |
| `page`, `limit` | Page from 1 to 10,000 and page size from 1 to 50. Defaults are page 1 and six results. |

`GET /api/properties/amenities` returns the amenity choices present in approved, available listings. Unsupported parameters, repeated scalar values, invalid options, and reversed rent ranges return HTTP 400. Text and filter lengths are bounded. The API escapes location and amenity matches and constructs text-search phrases from words to prevent user-supplied query operators.

The text index covers titles, locations, and nearby universities. The rent and newest indexes include the ID tie-breaker. These, and the amenity index, are partial indexes scoped to the same visibility predicate used by the API. [MongoDB text-index restrictions](https://www.mongodb.com/docs/manual/core/indexes/index-types/index-text/text-index-restrictions/)

## Compatibility and troubleshooting

- An unconditional pagination envelope would break existing callers. Pagination is opt-in at the API boundary, and the marketplace opts in on each request.
- Older search links using `budget` populate the frontend's maximum rent field. The next submitted search uses `maxRent`.
- If the frontend shows a results error after changing branches, restart the backend so the current code can initialize the search indexes. The page offers a retry after reconnecting.

## Manual check

1. Start MongoDB and both apps using the README. On `http://localhost:5173/`, search for **The Garden Room**, **Malabe**, or **SLIIT**.
2. Open **Filters**. Try rent from 20,000 to 25,000, **Private room**, **Women only**, then **Wi-Fi** and **Study desk**. Apply, then reload or paste the URL into another tab to confirm that the filters persist.
3. Switch among the three sort options. With more than six matching approved, available listings, use **Next** and **Previous**, then test the browser Back button. You can test pagination with the six demo records directly at `http://localhost:5000/api/properties?page=2&limit=2`.
4. Narrow the browser to mobile width. Open and close the filter panel, try a search with zero matches, and use **Clear all filters** to restore the results.

## Verification results

| Check | Result |
| --- | --- |
| Frontend and backend build and lint | Passed |
| npm dependency audits | Zero known vulnerabilities reported |
| Search API and MongoDB | Legacy array and budget behavior, individual and combined filters, all sorts, pagination, visibility, query validation, denied origins, and index plans passed |
| Chrome on desktop and mobile | Filter choices, rent-range validation, URL reload and Back, results count, pagination, favorites, clearing, loading, empty results, and error recovery passed |
| Phase 6 regression | Admin provisioning and permissions, owner edits, approval, rejection, and continued public visibility passed |
| Data preservation | Temporary fixtures were removed after verification. All existing property and user documents were unchanged, including the six demo listings. |
| Manual acceptance | The project owner confirmed successful Phase 7 manual testing, including mobile responsiveness, on 2026-12-11. |

The project owner identified the remaining Codex warning as a WebSocket transport fallback to HTTPS with OS error 11001. Separately, Git for Windows reported LF-to-CRLF conversion notices under `core.autocrlf=true`. Both development server error logs were empty, and `git diff --check` passed.

## සිංහල සාරාංශය

මෙම අදියරේදී නවාතැනේ නම, ප්‍රදේශය හෝ ආසන්න විශ්වවිද්‍යාලය අනුව සෙවිය හැක. මාසික කුලී පරාසය, කාමර වර්ගය, නවාතැන් ගත හැකි අය සහ පහසුකම් අනුව පෙරහන් යෙදිය හැක. පෙරහන්, වර්ග කිරීම සහ පිටු අංකය URL එකෙන් නැවත ලබාගත හැක. පොදු සෙවුම් ප්‍රතිඵලවල පෙන්වන්නේ අනුමත කළ, දැනට ලබාගත හැකි නවාතැන් පමණි.

පරීක්ෂා කිරීමට `SLIIT` යොදා සොයන්න. **Filters** විවෘත කර කුලී පරාසයක් සහ පහසුකම් තෝරන්න. ප්‍රතිඵල ලැබුණු පසු පිටුව නැවත පූරණය කර පෙරහන් එලෙසම පවතින බව තහවුරු කරන්න.

Frontend සහ backend ගොඩනැගීම්, lint පරීක්ෂා, API පරීක්ෂා සහ Chrome පරීක්ෂා සාර්ථක විය. පෙර සිටි පරිශීලකයන් සහ උදාහරණ නවාතැන් හය එලෙසම පවතී.

2026-12-11 දින ව්‍යාපෘති හිමිකරු ජංගම තිර ඇතුළුව හත්වැනි අදියරේ අතින් කළ පරීක්ෂා සාර්ථක බව තහවුරු කළේය.
