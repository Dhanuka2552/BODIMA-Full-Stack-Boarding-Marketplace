# BODIMA · Find your second home.

## Project handbook · ව්‍යාපෘති අත්පොත

**Current edition · නවතම සංස්කරණය** — Include [final completion, security, testing and staging](final-completion.md) after Phase 14. It supersedes older descriptions of missing request handling and support features. අවසාන පරිච්ඡේදයේ ගිණුම් ආරක්ෂාව, වාර්තා සහ සහාය සේවාව විස්තර කර ඇත.

**Editorial order for PDF production.** Use this page for chapters 1–5, then [API reference](api.md), [operations and launch](phase-14.md), [policy drafts](launch-policies.md) and the evidence appendices below. Keep the English and Sinhala text together, preserve the draft labels, use a Sinhala-capable embedded font such as Noto Sans Sinhala and check glyphs, table wrapping, heading bookmarks and links in the exported PDF. Omit operator-only files and environment contents. No final PDF is asserted here.

**සිංහල පිටපත සකස් කිරීම.** අරමුණු, භූමිකා, පද්ධති සැලැස්ම, දත්ත, සංවර්ධන ඉතිහාසය, API, මෙහෙයුම් සහ අනුමැතිය අවශ්‍ය ප්‍රතිපත්ති යන අනුපිළිවෙළට පරිච්ඡේද සකස් කරන්න. සිංහල අකුරු, පේළි බෙදීම සහ පිටු සබැඳි පරීක්ෂා කරන්න. මුරපද සහ උපස්ථ ඇතුළත් නොකරන්න.

## 1. Purpose and requirements · අරමුණ හා අවශ්‍යතා

Students and working professionals in Sri Lanka can search for boarding accommodation, compare approved available rooms, save options, request stays and ask questions. Owners manage their own listings and occupancy. Administrators review submissions. The system must protect account and conversation boundaries, prevent overlapping accepted bookings, retain request history and support keyboard and small-screen use. No payment, external messaging or guaranteed housing placement is provided.

ශ්‍රී ලංකාවේ සිසුන්ට හා රැකියාවල නිරත අයට නවාතැන් සොයා බැලීමට, සුරැකීමට සහ ඉල්ලීම් යැවීමට මෙම සේවාව උපකාරී වේ. හිමිකරු ඉඩකඩ යාවත්කාලීන කරයි. පරිපාලකයා දැන්වීම් සමාලෝචනය කරයි. එකම දින සඳහා ගැටෙන වෙන්කිරීම් දෙකක් පිළිගත නොහැකිය.

## 2. Workflows · භූමිකා

| Role · භූමිකාව | Workflow · ක්‍රියාවලිය |
|---|---|
| Guest · අමුත්තා | Search and filter → public details → sign in for protected actions. සෙවීමෙන් පසු තොරතුරු බලන්න. |
| Tenant · කුලීකරු | Save → request or inquire → review status → follow up after a reply. සුරකින්න, ඉල්ලීම යවන්න, පිළිතුර බලන්න. |
| Owner · හිමිකරු | Submit photos and listing → await review → maintain availability → decide requests. දැන්වීම ඉදිරිපත් කර ඉඩකඩ හා ඉල්ලීම් කළමනාකරණය කරන්න. |
| Administrator · පරිපාලක | Inspect pending revision → approve or reject with reason → monitor users and listings. අදාළ සංස්කරණය පරීක්ෂා කර තීරණය සටහන් කරන්න. |

## 3. Architecture · පද්ධති සැලැස්ම

React, Vite, strict TypeScript and Tailwind CSS render the interface. A browser sends same-origin requests to Express on Node.js. Role checks and input validation precede Mongoose operations. Atlas stores documents. The API streams authorized WebP data from authenticated Cloudinary assets. A background worker delivers embedded notification events. Local development uses loopback ports 5173 and 5000, local MongoDB and local uploads.

පරිශීලක අතුරුමුහුණත React මත ක්‍රියා කරයි. Express සේවාව අවසර හා දත්ත පරීක්ෂා කර MongoDB වෙත යොමු කරයි. ඡායාරූප ප්‍රවේශය සේවාදායකය හරහා පාලනය වේ. දැනුම්දීම් පසුබිමේ සකසයි. දේශීය, පරීක්ෂණ හා නිෂ්පාදන පරිසර වෙන වෙනම තබන්න.

## 4. Data model · දත්ත සම්බන්ධතා

| Collection | Relationship and important constraints |
|---|---|
| users | Unique normalized email, password hash and role. Tenant activity stores property references. |
| auth_sessions | Session ID to user ID. TTL on expiry plus request-time expiry validation. |
| properties | Owner and optional reviewer IDs, status, availability and image filenames. Text, sorting, amenities and owner indexes. |
| bookings | Tenant, owner and property references plus title snapshot. Partial unique active request per tenant/property and accepted property/day uniqueness. Move-out is exclusive. |
| inquiries | Tenant, owner, property and a single initial reply. Participant and time indexes. |
| messages | Inquiry, sender and recipient. Thread pagination and unread indexes. |
| notifications | Recipient, in-app destination, timestamp and read state. Durable event IDs prevent duplicate delivery. |
| rate_counters | Scoped keyed slots, hits and expiry. Transient. Recreate an empty collection with primary key and TTL after recovery. |
| support_cases | Requester, category, optional listing or conversation reference, decision and reviewer. One open deletion request per account. |

දත්ත සම්බන්ධතා පරිශීලක, දැන්වීම් සහ විමසීම් හඳුනාගැනීමේ අංක මත පදනම් වේ. දැන්වීමක් ඉවත් කළ පසුත් ඉතිහාස තොරතුරු පැවතිය හැකිය. ප්‍රතිසාධනයේදී අදාළ සම්බන්ධතා පරීක්ෂා කරන්න. තාවකාලික ඉල්ලීම් ගණක හිස්ව නැවත සාදන්න.

## 5. Development and evidence · සංවර්ධන ඉතිහාසය

Use short-lived feature branches from synchronized develop. Inspect the diff and secret scan, test isolated fixtures and review the PR against its exact head. After successful checks merge to develop and verify the push workflow. Main and public deployment require separate decisions. PR #12 merged Phase 13 into develop at 9b83181. Use the repository history for later review IDs. No inference is made about missing earlier PRs.

වෙනස්කම් වෙනම ශාඛාවක පරීක්ෂා කර සමාලෝචනයෙන් සහ CI පරීක්ෂණයෙන් පසු develop වෙත එක් කරන්න. main වෙත එක් කිරීම සහ ප්‍රසිද්ධ කිරීම වෙනම අනුමත කළ යුතුය.

| Phase | Preserved source · මූලාශ්‍රය |
|---|---|
| 1 | [Architecture · සැලැස්ම](phase-1.md) |
| 2 | [Homepage · මුල් පිටුව](phase-2.md) |
| 3 | [Database and API · දත්ත සේවාව](phase-3.md) |
| 4 | [Authentication · පිවිසීම](phase-4.md) |
| 5 | [Owner listings · දැන්වීම්](phase-5.md) |
| 6 | [Administration · පරිපාලනය](phase-6.md) |
| 7 | [Search · සෙවීම](phase-7.md) |
| 8 | [Tenant activity · කුලීකරුගේ ක්‍රියාකාරකම්](phase-8.md) |
| 9 | [Bookings and inquiries · වෙන්කිරීම් හා විමසීම්](phase-9.md) |
| 10 | [Messages and notifications · පණිවිඩ හා දැනුම්දීම්](phase-10.md) |
| 11 | [Visual design · දෘශ්‍ය සැලසුම](phase-11.md) |
| 12 | [Security and regression evidence · ආරක්ෂක පරීක්ෂණ](phase-12.md) |
| 13 | [Private staging and recovery · පරීක්ෂණ පරිසරය](phase-13.md) |
| 14 | [Launch, operations and limitations · දියත් කිරීම සහ නඩත්තුව](phase-14.md) |
| Final | [Account security, support, final checks · ගිණුම් ආරක්ෂාව සහ සහාය](final-completion.md) |

Historical chapters describe their own dates and scope. Follow Phase 14 for the current production proposal and [README](../README.md) for local setup.
