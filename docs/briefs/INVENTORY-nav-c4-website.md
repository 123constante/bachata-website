# INVENTORY: phone bar NavV3Bar (before C4)

Source: src/components/NavV3Bar.tsx on main. Mounted by src/components/GlobalHeader.tsx:216 only when `flags.navV3`; `md:hidden`. The admin app has no equivalent screen.

| # | Item | href / handler | aria-label | testid | C4 |
|---|------|----------------|------------|--------|----|
| 1 | Search (was bottom row) | openSearch | Search events, venues, people | header-search-phone | top-left, icon only |
| 2 | Tickets | /account/my-tickets | - | nav-v3-tickets | removed |
| 3 | Map | /city/<slug>/map | - | nav-v3-map | removed (landing link untouched) |
| 4 | Dancers | /dancers | - | nav-v3-dancers | kept |
| 5 | Profile | see states | see states | see states | emoji, last |
| 6 | Menu (was bottom row) | onMenu, preload on pointerenter/focus | Open menu | header-menu-button | top-right, icon only |
| 7 | Logo | homePath | Bachata Calendar home | - | centre, unchanged |
| 8 | Raffles (new) | /raffles | - | nav-v3-raffles | new |
| 9 | Community (new) | WHATSAPP_GROUP_URL, _blank, noopener | - | nav-v3-community | new |

Profile states: account (Link /account, "Your account", header-account-link); account external (`<a>` to www host, same label/testid); signin (/auth?mode=signin, "Sign in", header-sign-in-link); pending = resolving/unavailable (/account, "Your account", nav-v3-profile).

`--app-header-h` consumers: BentoPage.tsx:764,779; BottomNav.tsx:56; AppChrome.tsx:98; ProfileEntryRouter.tsx:135; HeaderSearch.tsx:293,297; GlobalLayout.tsx:173,272,317; GlobalHeader.tsx:202.

GAPS: header height at 390x844 not measured on a preview (logo row 48 -> 44; the 2px gradient line is rendered by GlobalHeader.tsx:376 inside the fixed 114px box). Profile no longer has a muted line icon.

Coverage: 9 items listed / 9 covered by a test (Map and Tickets covered as absent).
