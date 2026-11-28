# INVENTORY venue-add-w7e: `photos` uses in src/pages/VenueEntity.tsx (pre-change, main a98b76f)

| # | Use | Location | Fed by fallback? |
|---|-----|----------|------------------|
| 1 | `extractPhotos` (image_url + gallery_urls, deduped) | VenueEntity.tsx:218 | n/a source |
| 2 | `photos` memo | :400 | n/a source |
| 3 | `stepLightbox` wraps over `photos.length` | :517-522 | YES (uses heroPhotos) |
| 4 | JSON-LD `image: photos` | :529 | NO (flyer is not a venue photo) |
| 5 | `VenueHeroMosaic photos` + `onPhoto` clamp | :566-570 | YES |
| 6 | `VenueLightbox photos` | :752 | YES |
| 7 | Empty state = placeholder gradients inside VenueHeroMosaic | components/venue/VenueHeroMosaic.tsx | unchanged when no poster |

GAPs: none found (no other `photos` consumer in the page). Note VenueHeroMosaic shows placeholder labels ("Main studio") for empty slots; a one-item list fills slot 1 only.

Coverage: 7 uses found, 3 fed (hero, lightbox, step), 1 deliberately not (JSON-LD), 3 n/a.
