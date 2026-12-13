# Sources and adaptation notes

Flight uses original mesh lofts, original symbols, synthesized sounds and seeded geometry. There are no external aircraft, imagery or map tile packs. No Google or Cesium token, OpenSky feed, hosted AI call or Open-Meteo endpoint is required or enabled. No OSM tile service is used.

- **OurAirports** [dataset](https://ourairports.com/data/), public domain. 2026-12-13 CSV extract: one long open strip per selected airport, midpoint computed from runway endpoints, true bearing, original dimensions in feet converted to meters. The field elevation is the airport elevation. Surroundings are illustrative.
- **Elevation** [Mapzen Terrain Tiles via AWS Open Data](https://registry.opendata.aws/terrain-tiles/), [per-source terms](https://github.com/tilezen/joerd/blob/master/docs/data-sources.md), [attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). The recorded KSAT grid samples Terrarium 10/231/424 at five-pixel strides; US elevation credits USGS. Live reads only the visible region (10 to 12 zoom, near-edge neighbors), retains twelve normalized tiles in the client, and falls back to a seed when missing. No bulk prefetch. Full attribution below and inside Data.
- **Weather** [Aviation Weather Center](https://aviationweather.gov/data/api/), US government METAR observations. KSAT on 2026-12-13 at 21:51 UTC is the recorded input. Cloud cover codes are mapped to a visual density. Wind reported from a direction in knots becomes a vector toward the opposite heading in m/s. A station observation is not a gridded weather field. One ten-minute keyed cache per station per warm instance (14 allowlisted stations); requests coalesce, honor 429 and Retry-After. Shared upstream limits still apply across instances. A deliberately broader station bundle timed out in scouting, so only the single selected station is requested.
- **Data Storm** [USGS M4.5+ past day feed](https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson), US government event facts, sampled 2026-12-13. Times are UTC epoch milliseconds. Five-minute upstream cache. Never use this display for alerts.
- **Internet Atlas** [MediaWiki geosearch](https://www.mediawiki.org/wiki/API:Geosearch), 10 km around a selected airfield. 2026-12-13 KSAT article titles and coordinates normalized from Wikipedia contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Article links identify each source by page ID. The adapted Wikipedia data retains that license. Cached for a day; custom user agent and link to the project per [API etiquette](https://www.mediawiki.org/wiki/API:Etiquette). Only plain titles, coordinates and integer page IDs enter the client. No remote HTML or script is loaded.
- These normalized facts are in `src/providers`; `scripts/record-fixtures.py` accepts a directory of saved weather, atlas and quake JSON. Replaying a historical session never fetches replacement observations. The live probe is separate from deterministic CI.

## Elevation credits
* ArcticDEM terrain data DEM(s) were created from DigitalGlobe, Inc., imagery and
  funded under National Science Foundation awards 1043681, 1559691, and 1542736;
* Australia terrain data © Commonwealth of Australia (Geoscience Australia) 2017;
* Austria terrain data © offene Daten Österreichs – Digitales Geländemodell (DGM)
  Österreich;
* Canada terrain data contains information licensed under the Open Government
  Licence – Canada;
* Europe terrain data produced using Copernicus data and information funded by the
  European Union - EU-DEM layers;
* Global ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration
* Mexico terrain data source: INEGI, Continental relief, 2016;
* New Zealand terrain data Copyright 2011 Crown copyright (c) Land Information New
  Zealand and the New Zealand Government (All rights reserved);
* Norway terrain data © Kartverket;
* United Kingdom terrain data © Environment Agency copyright and/or database right
  2015. All rights reserved;
* United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data
  courtesy of the U.S. Geological Survey.

## Atlas postcards

The Atlas composer turns a selected place into an original fictional race, camera track and flight briefing. It hashes the validated marker, maps longitude to heading and absolute latitude to relief, and selects a matching camera track and aircraft. This is not a reconstruction of the article subject or a generated claim about it. The article URL is built only from an integer ID. Exported cards keep source and license labels. A synthetic marker works offline. No live text is executed or interpreted as instructions.

A crawling integration was available for development, not established as an authorized no-cost runtime for this site. Metered AI generation was not approved. Neither adapter was activated. No language model, Firecrawl quota, extra subscription or visitor key was used. The keyless article lookup and local creative transformation do different jobs. A subsequent provider must add a distinct capability and pass a separate terms, data-rights, security and budget check.
