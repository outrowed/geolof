# Geolof map

Geolof displays OpenStreetMap data with [react-map-gl's MapLibre entry point](https://visgl.github.io/react-map-gl/docs/api-reference/maplibre/map). The map loads the public [OpenFreeMap Liberty style](https://openfreemap.org/quick_start/) directly, using its vector tiles, glyphs and sprites. Vite bundles the MapLibre worker separately. No account or API key is required.

The map displays linked credits to OpenFreeMap, OpenMapTiles and [OpenStreetMap contributors (ODbL)](https://www.openstreetmap.org/copyright) on both map views. The app requests assets for interactive viewing only. It does not scrape tiles, prefetch regions, offer offline downloads or use `tile.openstreetmap.org`. The service is best effort; see the [OpenFreeMap terms](https://openfreemap.org/tos/) and [privacy policy](https://openfreemap.org/privacy/). The browser sends map asset requests to the provider; report text is not included in those requests.

## Reporting and sharing

The report button opens `/new/pin`. Click or tap the map where the item was last seen, or enter decimal coordinates. Report text and coordinates stay in local storage in this browser. The map and report directory show those saved pins. A shared URL contains coordinates only, so it works on another device without exposing the report text or requiring that device to have the report in storage. OpenStreetMap can show the same point for reference. Geolof does not calculate routes.

The existing public form and API remain available for reports without a pin. Geolof does not send pinned reports to the server or synchronize them between devices. Shared reporting requires a later backend change.
