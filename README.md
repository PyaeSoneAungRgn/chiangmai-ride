# Chiang Mai ride

A relaxed 3D motorcycle game in the browser, on the real streets of Chiang Mai: about 7,400 km of road, from the old city to the temple on Doi Suthep.

- `public/` is the whole game. It is plain JavaScript with three.js included, so there is no build step.
- `src/index.js` runs the rooms for riding together, with Durable Objects. It passes positions between up to 8 riders and the room settings that the host chose. It stores nothing.
- `map-data/` holds the scripts that made the files in `public/data/`, and the test scripts. They have paths from the machine they were written on.

## Run it

    npm install
    npm run dev

## Deploy it

The game is served by Cloudflare Workers as static files, with a small Worker for the rooms, set up in `wrangler.jsonc`. `npm run deploy` publishes it. When the repository is connected in the Cloudflare dashboard, each push to `main` publishes too.

## Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and [Overture Maps Foundation](https://overturemaps.org). Elevation from [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/). Rendering by [three.js](https://threejs.org), MIT licence in `public/vendor/`. Keep the map credit visible in the game.
