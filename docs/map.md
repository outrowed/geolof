# Geolof map

Geolof displays OpenStreetMap data with [react-map-gl's MapLibre entry point](https://visgl.github.io/react-map-gl/docs/api-reference/maplibre/map). The map loads the public [OpenFreeMap Liberty style](https://openfreemap.org/quick_start/) directly, using its vector tiles, glyphs and sprites. Vite bundles the MapLibre worker separately. No account or API key is required.

The map displays linked credits to OpenFreeMap, OpenMapTiles and [OpenStreetMap contributors (ODbL)](https://www.openstreetmap.org/copyright) on both map views. The app requests assets for interactive viewing only. It does not scrape tiles, prefetch regions, offer offline downloads or use `tile.openstreetmap.org`. The service is best effort; see the [OpenFreeMap terms](https://openfreemap.org/tos/) and [privacy policy](https://openfreemap.org/privacy/). The browser sends map asset requests to the provider; report text is not included in those requests.

## Unified reports and map points

There is one report form at `/new`. It contains the original public report fields, a free-text area plus optional sublocation detail, and an optional map picker. A report may have a latitude/longitude pair or no point at all; both cases use the same `reports` table and API.

- `POST /api/v1/reports` accepts optional `latitude` and `longitude` numbers. They must be sent together and fall inside -90..90 / -180..180.
- The map fetches `GET /api/v1/reports?hasCoordinates=true` and displays only reports with both coordinates.
- A map marker opens the same public report detail at `/report/:id`; there is no separate map-report record.
- No report data or pins are stored in `localStorage`.

Right-click or long-press the map to open its context menu and mark that point without moving the camera. With the map focused, Shift+F10 opens the menu at the center of the current view. The report action prefills the selected coordinates. Report markers use category icons (a generic icon for unknown categories). Selecting a report marker opens a popup beside it; outside interaction, Escape, or moving the map closes it. Report creation timestamps are shown in WIB.

The report form can ask the browser for the reporter's current position through `navigator.geolocation`. The browser decides the source (GPS, Wi-Fi, cell towers, or a network estimate) and the accuracy, so the form shows the reported accuracy and only prefills the pin; the reporter still confirms or moves it before submitting. A denied permission, unavailable position, timeout, or unsupported browser is explained in place and never blocks sending a report without a pin. Geolocation is only requested after an explicit button press.

A coordinate-only share link uses `/map?lng=...&lat=...`. It shares a location, not report text. Its reference marker does not intercept clicks on report pins. OpenStreetMap can show the same point for reference. Geolof does not calculate routes.

## Universitas Indonesia, Depok

Both the viewer and the picker start with the Depok campus in view. The preset includes a buffer around [OSM campus way 401969868](https://www.openstreetmap.org/way/401969868). It is a viewing area, not a legal boundary or restriction on reports. The map’s **Kembali ke kampus** button restores the original center, zoom, and orientation. Homepage landmark links open reference locations without selecting a report location. A valid shared point takes precedence over the campus camera on first load.

Landmark coordinates in `src/lib/campus-places.ts` are approximate centers from OpenStreetMap, verified 2026-12-09: [Fasilkom](https://www.openstreetmap.org/way/113537103), [Perpustakaan Pusat](https://www.openstreetmap.org/way/297131484), [Balairung](https://www.openstreetmap.org/way/113545005), [Masjid Ukhuwah Islamiyah](https://www.openstreetmap.org/relation/3945040), and [Stasiun Universitas Indonesia](https://www.openstreetmap.org/relation/17192535). These are reference locations, not doorways, routing instructions, or lost-item reports. The small reference dataset is from OpenStreetMap contributors under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/); no geocoding calls are made at runtime.
