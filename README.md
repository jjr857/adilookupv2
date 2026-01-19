```markdown
# adilookup

Small app that:
- Accepts an address,
- Calls the US Census Geocoder,
- Extracts the tract and compares to an allowed list (`allowed_tracts.json`),
- Returns eligibility + diagnostics.

Local run
1. Node 18+ recommended.
2. Install:
   npm install
3. Start:
   npm start
4. Open: http://localhost:3000

API
POST /api/lookup
Body: { "address": "1 Courthouse Way, Boston, MA" }

Response includes:
- eligible (boolean)
- matchedVariant (which normalized form matched)
- variantsTested
- tractFromGeocoder
- rawGeocoderMatch

Deploy options
- Render (recommended for simple auto-deploy): connect your GitHub repo in Render, use start command `node server.js`. I included `render.yaml` so Render can configure the service automatically if you choose.
- GitHub Actions + GHCR (I included a workflow) will build and push a Docker image to GitHub Container Registry automatically on push to main.

Notes
- The app uses Node 18 global fetch; if deploying to a platform with Node < 18, either add `node-fetch` or update runtime.
- If you want stricter tract matching rules, tell me which canonical format to enforce and I'll update the normalization logic.
```