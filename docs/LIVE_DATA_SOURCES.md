# WAYPOINT live data sources

WAYPOINT now loads nearby places, current weather, map tiles, and road routes from public services instead of the bundled Bengaluru sample catalogue.

## Providers

| Feature | Provider | Data used | Cache in the browser |
|---|---|---|---|
| Location search | Open-Meteo Geocoding API | Searchable city and administrative-area names, country, timezone and coordinates | No persistent cache |
| Nearby destinations | OpenStreetMap Overpass API | Named places, coordinates, categories, opening-hour tags, fee tags, contact details, access tags, optional image links | 30 minutes |
| Current weather | Open-Meteo Forecast API | Current temperature, feels-like temperature, humidity, precipitation, weather code, wind speed, hourly precipitation probability | 10 minutes |
| Air quality | Open-Meteo Air Quality API | Modelled PM2.5, PM10 and UV index for the selected location | 10 minutes |
| Walking, cycling, driving | FOSSGIS OSRM services | Road route geometry, route distance, route duration and leg summaries | 30 minutes |
| Map display | OpenStreetMap standard raster tiles | Map tiles for the current visible map view | Browser HTTP cache |

The app supports searching for a city or administrative area through Open-Meteo Geocoding, selecting a result, or requesting device location only after the user selects **Use my location**. If neither is used, it searches around the central Bengaluru fallback coordinate. Coordinates are sent to the selected public providers when they are used.

## Data quality rules

- Air-quality PM2.5 and PM10 are modelled forecast values, not roadside sensor readings. The interface does not translate them into India's CPCB AQI bands.
- Ratings and review counts are not invented. OpenStreetMap place records do not provide a consistent rating/review field, so the interface marks them as unavailable.
- Prices are shown only when a fee is explicitly listed as INR, or a record states `fee=no`. Other fee formats are left unknown.
- Opening hours are shown only when an `opening_hours` tag exists.
- Place descriptions, accessibility notes, images, websites and phone numbers are shown only when present in the source tags. Suggested visit durations remain planning estimates, not live facts.
- Road route calculations are separate from straight-line distance estimates. When routing is unavailable, the interface labels the fallback estimate.
- Public transport is intentionally disabled until a suitable transit-routing provider is integrated.

## Usage and production notes

These are public/community services, not guaranteed production SLAs.

- Overpass can return `429 Too Many Requests` or `504 Gateway Timeout` when busy. The client caches place results and spaces new searches to reduce load. See the [Overpass command-line and HTTP behaviour guide](https://dev.overpass-api.de/command_line.html).
- The FOSSGIS routing service asks clients to use no more than one request per second and avoid scraping/heavy use. The client applies a one-second request spacing and a local cache. See [routing.openstreetmap.de service information](https://routing.openstreetmap.de/about.html).
- OpenStreetMap standard tiles require visible attribution, browser caching, a valid page referrer, and no bulk/offline tile downloads. Use a switchable tile provider or self-hosted service if the product needs larger-scale commercial use, offline maps or guaranteed uptime. See the [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/).
- Open-Meteo's public API terms describe free use for open-source and non-commercial applications; commercial use requires contacting Open-Meteo. See the [Open-Meteo project terms and attribution](https://github.com/open-meteo/open-meteo#terms--privacy).

Before a public commercial launch, review each provider's current terms and replace public/shared endpoints with suitable contracted providers, usage limits, monitoring, and service-level guarantees.

## Configuration

The public endpoints can be overridden at build time using the values in `.env.example`. Do not place private keys in `VITE_*` variables; Vite exposes those values to the browser bundle.
