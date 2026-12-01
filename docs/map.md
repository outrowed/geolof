# Geolof map

Geolof displays OpenStreetMap data with [react-map-gl's MapLibre entry point](https://visgl.github.io/react-map-gl/docs/api-reference/maplibre/map). The map loads the public [OpenFreeMap Liberty style](https://openfreemap.org/quick_start/) directly, using its vector tiles, glyphs and sprites. Vite bundles the MapLibre worker separately. No account or API key is required.

The map displays linked credits to OpenFreeMap, OpenMapTiles and [OpenStreetMap contributors (ODbL)](https://www.openstreetmap.org/copyright) on both map views. The app requests assets for interactive viewing only. It does not scrape tiles, prefetch regions, offer offline downloads or use `tile.openstreetmap.org`. The service is best effort; see the [OpenFreeMap terms](https://openfreemap.org/tos/) and [privacy policy](https://openfreemap.org/privacy/). The browser sends map asset requests to the provider; report text is not included in those requests.

## Reporting and sharing

The report button opens `/new/pin`. Click or tap the map where the item was last seen, or enter decimal coordinates. Report text and coordinates stay in local storage in this browser. The map and report directory show those saved pins. A shared URL opens `/map` and contains coordinates only, so it works on another device without exposing the report text or requiring that device to have the report in storage. OpenStreetMap can show the same point for reference. Geolof does not calculate routes.

The existing public form and API remain available for reports without a pin. Geolof does not send pinned reports to the server or synchronize them between devices. Shared reporting requires a later backend change.

## Universitas Indonesia, Depok

Both the viewer and the picker start with the Depok campus in view. The preset includes a buffer around [OSM campus way 401969868](https://www.openstreetmap.org/way/401969868). It is a viewing area, not a legal boundary or restriction on reports. A shortcut moves the camera without selecting a report location; click the desired point separately. A valid shared point takes precedence over the campus camera on first load.

Landmark coordinates in `src/lib/campus-places.ts` are approximate centers from OpenStreetMap, verified 2026-12-09: [Fasilkom](https://www.openstreetmap.org/way/113537103), [Perpustakaan Pusat](https://www.openstreetmap.org/way/297131484), [Balairung](https://www.openstreetmap.org/way/113545005), [Masjid Ukhuwah Islamiyah](https://www.openstreetmap.org/relation/3945040), and [Stasiun Universitas Indonesia](https://www.openstreetmap.org/relation/17192535). These are reference locations, not doorways, routing instructions, or lost-item reports. The small reference dataset is from OpenStreetMap contributors under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/); no geocoding calls are made at runtime.
