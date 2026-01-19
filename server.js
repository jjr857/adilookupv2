// Simple Express server: POST /api/lookup { address: "..." }
// Calls Census Geocoder and tests tract against allowed list.

import express from "express";
import fs from "fs";
import path from "path";
import fetch from "node-fetch";

const app = express();
app.use(express.json());
app.use(express.static("public"));

const allowedPath = path.join(process.cwd(), "allowed_tracts.json");
const allowedRaw = JSON.parse(fs.readFileSync(allowedPath, "utf8"));
// ensure unique strings
const allowedSet = new Set(allowedRaw.map(String));

function normalizeVariants(tractRaw) {
  // produce possible normalizations to compare against the allowed set
  // tractRaw: string (example: "008030" or "80300" etc.)
  if (!tractRaw) return [];

  const variants = new Set();

  const raw = String(tractRaw).trim();
  variants.add(raw);

  // last 6 characters (if API returns full GEOID)
  if (raw.length >= 6) variants.add(raw.slice(-6));

  // remove non-digits
  const digitsOnly = raw.replace(/\D/g, "");
  if (digitsOnly) variants.add(digitsOnly);

  // strip leading zeros
  const noLeadingZeros = digitsOnly.replace(/^0+/, "");
  if (noLeadingZeros) variants.add(noLeadingZeros);

  // sometimes tracts are represented with implied trailing zeros (e.g. "103" -> "10300")
  // if numeric parts are short, produce a right-padded 5/6-digit form
  if (noLeadingZeros.length <= 5) {
    variants.add(noLeadingZeros.padEnd(5, "0"));
    variants.add(noLeadingZeros.padEnd(6, "0"));
  }

  return Array.from(variants);
}

function isAllowed(tractRaw) {
  const variants = normalizeVariants(tractRaw);
  for (const v of variants) {
    if (allowedSet.has(v)) return { ok: true, match: v, variants };
  }
  return { ok: false, variants };
}

app.post("/api/lookup", async (req, res) => {
  try {
    const { address } = req.body;
    if (!address || typeof address !== "string") {
      return res.status(400).json({ error: "Missing or invalid 'address' in body" });
    }

    // Call Census Geocoder: one-line address endpoint
    const params = new URLSearchParams({
      address: address,
      benchmark: "Public_AR_Current", // fallback benchmark; you can change to 2020 if needed
      vintage: "Current_Current",
      format: "json",
    });
    const url = `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?${params.toString()}`;

    const r = await fetch(url);
    if (!r.ok) {
      return res.status(502).json({ error: "Census geocoder error", status: r.status });
    }
    const json = await r.json();

    const matches = json.result?.addressMatches || [];
    if (matches.length === 0) {
      return res.json({ eligible: false, reason: "no_match", details: { address, geocoderResponse: json } });
    }

    // take the best match (first)
    const best = matches[0];
    const geogs = best.geographies || {};
    const censusTracts = geogs["Census Tracts"] || geogs["Census Tract"] || [];
    const tractObj = censusTracts[0] || {};
    // common field names: "TRACT" or "TRACTCE"
    const tractCode = tractObj.TRACT || tractObj.TRACTCE || tractObj.TRCT || tractObj.Geoid || null;

    const compare = isAllowed(tractCode);
    const response = {
      eligible: compare.ok,
      matchedVariant: compare.match || null,
      variantsTested: compare.variants,
      tractFromGeocoder: tractCode || null,
      geographies: censusTracts,
      rawGeocoderMatch: best,
    };

    return res.json(response);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "internal_error", message: String(err) });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});