import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type GarmentCategory =
  | "outerwear"
  | "tops"
  | "bottoms"
  | "shoes"
  | "accessories";

interface WardrobeRecord {
  id: string;
  name: string;
  category: GarmentCategory;
  subcategory: string | null;
  brand: string | null;
  size: string | null;
  color_name: string | null;
  dominant_hex: string | null;
  fabric_notes: string | null;
  weather_tags: string[] | null;
  occasion_tags: string[] | null;
  original_image_path: string | null;
  flatlay_image_path: string | null;
  laundry_status: string | null;
  drying_ready_at: string | null;
  wear_count: number | null;
}

interface WeatherSummary {
  city: string;
  current_temp_c: number;
  feels_like_c: number;
  min_temp_c: number;
  max_temp_c: number;
  diurnal_swing_c: number;
  max_rain_prob: number;
  avg_humidity: number;
  max_wind_kmh: number;
  max_uv: number;
  condition: string;
  drying_hours_estimate: number;
  needs_layer: boolean;
  needs_rain_gear: boolean;
  fetched_at: string;
  is_stale: boolean;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function normalizeOccasionToken(occasion: string): string {
  const lower = occasion.toLowerCase();
  if (lower.includes("office") || lower.includes("work")) return "home_office";
  if (lower.includes("school")) return "school_run";
  if (lower.includes("church")) return "church";
  if (lower.includes("family")) return "family_outing";
  if (lower.includes("formal") || lower.includes("dinner")) return "formal";
  if (lower.includes("smart")) return "smart_casual";
  return "casual";
}

function describeCondition(
  tempC: number,
  rainProb: number,
  swingC: number
): string {
  if (rainProb >= 65) return "Rain Likely";
  if (rainProb >= 40) return "Afternoon Showers";
  if (swingC >= 8) return "Crisp Diurnal Swing";
  if (tempC >= 26) return "Warm & Bright";
  if (tempC <= 15) return "Cool Studio Air";
  return "Mild & Balanced";
}

async function fetchHourlyWeather(
  city: string,
  lat: number,
  lon: number
): Promise<WeatherSummary> {
  const nowIso = new Date().toISOString();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
      String(lat)
    )}&longitude=${encodeURIComponent(
      String(lon)
    )}&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,relative_humidity_2m,wind_speed_10m,uv_index&timezone=auto&forecast_days=2`;

    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });

    if (!res.ok) {
      throw new Error(`Open-Meteo HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      hourly?: {
        time?: string[];
        temperature_2m?: number[];
        apparent_temperature?: number[];
        precipitation_probability?: number[];
        relative_humidity_2m?: number[];
        wind_speed_10m?: number[];
        uv_index?: number[];
      };
    };

    const times = data.hourly?.time ?? [];
    const temps = data.hourly?.temperature_2m ?? [];
    const apparent = data.hourly?.apparent_temperature ?? temps;
    const rainProb = data.hourly?.precipitation_probability ?? [];
    const humidity = data.hourly?.relative_humidity_2m ?? [];
    const wind = data.hourly?.wind_speed_10m ?? [];
    const uv = data.hourly?.uv_index ?? [];

    if (temps.length === 0) {
      throw new Error("Empty hourly forecast");
    }

    // Determine starting hour index closest to current time
    const nowMs = Date.now();
    let startIdx = 0;
    let bestDiff = Number.POSITIVE_INFINITY;
    for (let i = 0; i < Math.min(times.length, 30); i++) {
      const parsedMs = Date.parse(times[i]);
      if (!Number.isNaN(parsedMs)) {
        const diff = Math.abs(parsedMs - nowMs);
        if (diff < bestDiff) {
          bestDiff = diff;
          startIdx = i;
        }
      }
    }

    const windowEnd = Math.min(temps.length, startIdx + 18);
    const sliceTemps = temps.slice(startIdx, windowEnd);
    const sliceApparent = apparent.slice(startIdx, windowEnd);
    const sliceRain = rainProb.slice(startIdx, windowEnd);
    const sliceHumidity = humidity.slice(startIdx, windowEnd);
    const sliceWind = wind.slice(startIdx, windowEnd);
    const sliceUv = uv.slice(startIdx, windowEnd);

    const currentTemp = Math.round(sliceTemps[0] ?? 19);
    const feelsLike = Math.round(sliceApparent[0] ?? currentTemp);
    const minTemp = Math.round(Math.min(...sliceApparent));
    const maxTemp = Math.round(Math.max(...sliceApparent));
    const diurnalSwing = Math.max(0, maxTemp - minTemp);
    const maxRain = Math.round(Math.max(0, ...sliceRain));
    const avgHum = Math.round(
      sliceHumidity.reduce((a, b) => a + b, 0) / Math.max(1, sliceHumidity.length)
    );
    const maxWind = Math.round(Math.max(0, ...sliceWind));
    const maxUv = Math.round(Math.max(0, ...sliceUv) * 10) / 10;

    const dryingHours = avgHum >= 75 ? 24 : avgHum >= 60 ? 18 : 12;
    const needsLayer = diurnalSwing >= 7 || minTemp <= 17;
    const needsRainGear = maxRain >= 40;

    return {
      city,
      current_temp_c: currentTemp,
      feels_like_c: feelsLike,
      min_temp_c: minTemp,
      max_temp_c: maxTemp,
      diurnal_swing_c: diurnalSwing,
      max_rain_prob: maxRain,
      avg_humidity: avgHum,
      max_wind_kmh: maxWind,
      max_uv: maxUv,
      condition: describeCondition(currentTemp, maxRain, diurnalSwing),
      drying_hours_estimate: dryingHours,
      needs_layer: needsLayer,
      needs_rain_gear: needsRainGear,
      fetched_at: nowIso,
      is_stale: false,
    };
  } catch {
    return {
      city,
      current_temp_c: 19,
      feels_like_c: 18,
      min_temp_c: 14,
      max_temp_c: 22,
      diurnal_swing_c: 8,
      max_rain_prob: 45,
      avg_humidity: 72,
      max_wind_kmh: 14,
      max_uv: 5,
      condition: "Cached Curitiba Baseline",
      drying_hours_estimate: 18,
      needs_layer: true,
      needs_rain_gear: true,
      fetched_at: nowIso,
      is_stale: true,
    };
  } finally {
    clearTimeout(timer);
  }
}

function scoreItemForContext(
  item: WardrobeRecord,
  weather: WeatherSummary,
  occasionToken: string
): number {
  let score = 10;
  const wTags = item.weather_tags ?? ["mild"];
  const oTags = (item.occasion_tags ?? ["casual"]).map((t) => t.toLowerCase());

  if (weather.needs_rain_gear && wTags.includes("rain")) score += 8;
  if (weather.min_temp_c <= 17 && wTags.includes("cool")) score += 6;
  if (weather.max_temp_c >= 25 && wTags.includes("hot")) score += 6;
  if (weather.current_temp_c > 16 && weather.current_temp_c < 26 && wTags.includes("mild")) {
    score += 4;
  }

  if (oTags.includes(occasionToken)) score += 7;
  else if (
    (occasionToken === "church" || occasionToken === "formal") &&
    oTags.includes("smart_casual")
  ) {
    score += 4;
  } else if (oTags.includes("casual")) {
    score += 2;
  }

  // Subtle boost for items with studio flat-lay cutouts
  if (item.flatlay_image_path) score += 2;
  // Slight freshness bonus for less-worn clean pieces
  score += Math.max(0, 3 - Math.min(3, Math.floor((item.wear_count ?? 0) / 4)));

  return score;
}

function formatDryingNote(item: WardrobeRecord, dryingHours: number): string {
  const status = item.laundry_status ?? "clean";
  if (status === "drying") {
    if (item.drying_ready_at) {
      const readyMs = Date.parse(item.drying_ready_at);
      if (!Number.isNaN(readyMs)) {
        const diffHours = Math.round((readyMs - Date.now()) / (1000 * 60 * 60));
        if (diffHours <= 0) return `${item.name} excluded — drying, ready soon`;
        if (diffHours <= 12) return `${item.name} excluded — drying (~${diffHours}h left)`;
        return `${item.name} excluded — drying, ready tomorrow`;
      }
    }
    return `${item.name} excluded — drying (~${dryingHours}h in studio humidity)`;
  }
  if (status === "laundry") {
    return `${item.name} excluded — in laundry`;
  }
  return `${item.name} excluded — in repair/tailoring`;
}

function buildReasonLine(
  weather: WeatherSummary,
  occasion: string,
  hasOuterwear: boolean,
  lookIndex: number
): string {
  const cityShort = weather.city.split(",")[0].trim() || "Curitiba";
  const parts: string[] = [];

  if (hasOuterwear && weather.needs_layer) {
    parts.push(
      `Layered for ${weather.current_temp_c}°C (${weather.min_temp_c}°–${weather.max_temp_c}° swing)`
    );
  } else {
    parts.push(`Calibrated for ${weather.current_temp_c}°C in ${cityShort}`);
  }

  if (weather.needs_rain_gear) {
    parts.push(`${weather.max_rain_prob}% rain window`);
  } else if (lookIndex === 1) {
    parts.push(`${occasion} polish`);
  } else if (lookIndex === 2) {
    parts.push(`high-rotation clean staples`);
  }

  return parts.join(" · ");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return jsonResponse({ error: "Missing Authorization bearer token." }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!supabaseUrl || !supabaseAnonKey) {
      return jsonResponse({ error: "Supabase runtime environment unavailable." }, 500);
    }

    const userJwt = authHeader.replace(/^Bearer\s+/i, "").trim();
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${userJwt}` } },
      auth: { persistSession: false },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(userJwt);
    if (authError || !user) {
      return jsonResponse({ error: "Invalid or expired user session." }, 401);
    }

    const body = (await req.json().catch(() => ({}))) as {
      occasion?: string;
      seed?: number;
    };

    const [{ data: profile }, { data: wardrobeRows, error: wardrobeErr }] =
      await Promise.all([
        supabase
          .from("profiles")
          .select(
            "weather_city, weather_lat, weather_lon, temp_unit, weekly_schedule, style_archetypes, core_palette, hard_constraints"
          )
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("wardrobe_items")
          .select(
            "id, name, category, subcategory, brand, size, color_name, dominant_hex, fabric_notes, weather_tags, occasion_tags, original_image_path, flatlay_image_path, laundry_status, drying_ready_at, wear_count"
          )
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
      ]);

    if (wardrobeErr) {
      throw new Error(wardrobeErr.message);
    }

    const city = profile?.weather_city || "Curitiba, Brazil";
    const lat = typeof profile?.weather_lat === "number" ? profile.weather_lat : -25.4284;
    const lon = typeof profile?.weather_lon === "number" ? profile.weather_lon : -49.2733;
    const occasion = body.occasion?.trim() || "Home Office";
    const seed = typeof body.seed === "number" && Number.isFinite(body.seed) ? Math.abs(Math.floor(body.seed)) : 0;

    const weather = await fetchHourlyWeather(city, lat, lon);
    const occasionToken = normalizeOccasionToken(occasion);

    const allItems = (wardrobeRows ?? []) as WardrobeRecord[];
    const cleanItems = allItems.filter(
      (i) => (i.laundry_status ?? "clean") === "clean"
    );
    const excludedItems = allItems.filter(
      (i) => (i.laundry_status ?? "clean") !== "clean"
    );

    const exclusions = excludedItems.map((item) => ({
      id: item.id,
      name: item.name,
      category: item.category,
      status: item.laundry_status ?? "laundry",
      note: formatDryingNote(item, weather.drying_hours_estimate),
    }));

    const sortPool = (cat: GarmentCategory): WardrobeRecord[] =>
      cleanItems
        .filter((i) => i.category === cat)
        .sort(
          (a, b) =>
            scoreItemForContext(b, weather, occasionToken) -
            scoreItemForContext(a, weather, occasionToken)
        );

    const pools: Record<GarmentCategory, WardrobeRecord[]> = {
      outerwear: sortPool("outerwear"),
      tops: sortPool("tops"),
      bottoms: sortPool("bottoms"),
      shoes: sortPool("shoes"),
      accessories: sortPool("accessories"),
    };

    // Build honest weather compromise note if clean matches are scarce
    const missingParts: string[] = [];
    if (weather.needs_rain_gear && !cleanItems.some((i) => (i.weather_tags ?? []).includes("rain"))) {
      missingParts.push("rain-ready outerwear or water-safe footwear");
    }
    if (pools.tops.length === 0) missingParts.push("clean tops");
    if (pools.bottoms.length === 0) missingParts.push("clean bottoms");
    if (pools.shoes.length === 0) missingParts.push("clean shoes");

    const compromiseParts: string[] = [];
    if (cleanItems.length > 0 && missingParts.length > 0) {
      compromiseParts.push(
        `Limited clean matches for ${weather.condition.toLowerCase()} (${missingParts.join(", ")} missing)`
      );
    }
    if (
      cleanItems.length > 0 &&
      pools.tops.length <= 1 &&
      pools.bottoms.length <= 1
    ) {
      compromiseParts.push(
        "Add 1–2 more tops or bottoms to avoid repeating core staples across all 3 daily looks"
      );
    }
    const compromise_banner =
      compromiseParts.length > 0 ? compromiseParts.join(" · ") : null;

    // Compose 3 distinct combinations rotating deterministically by `seed`
    const looks: Array<{
      id: string;
      occasion: string;
      reason_line: string;
      items: Array<{
        slot: GarmentCategory;
        wardrobe_item_id: string;
        display_label: string;
        name: string;
        dominant_hex: string | null;
        image_path: string | null;
      }>;
    }> = [];

    if (cleanItems.length > 0) {
      const seenKeys = new Set<string>();

      for (let idx = 0; idx < 3; idx++) {
        const pick = (cat: GarmentCategory, offset: number): WardrobeRecord | null => {
          const list = pools[cat];
          if (list.length === 0) return null;
          return list[(seed + idx + offset) % list.length];
        };

        const includeOuterwear =
          pools.outerwear.length > 0 &&
          (weather.needs_layer || weather.needs_rain_gear || idx % 2 === 0);

        let outer = includeOuterwear ? pick("outerwear", 0) : null;
        let top = pick("tops", idx);
        let bottom = pick("bottoms", idx * 2);
        let shoe = pick("shoes", idx);
        const accessory = pools.accessories.length > 0 && idx === 2 ? pick("accessories", 0) : null;

        // Deduplicate combo key if pools allow variation
        const comboKey = `${outer?.id ?? ""}|${top?.id ?? ""}|${bottom?.id ?? ""}|${shoe?.id ?? ""}`;
        if (seenKeys.has(comboKey) && (pools.tops.length > 1 || pools.bottoms.length > 1 || pools.outerwear.length > 1)) {
          top = pick("tops", idx + 1);
          bottom = pick("bottoms", idx + 1);
          if (includeOuterwear) outer = pick("outerwear", idx + 1);
        }
        seenKeys.add(`${outer?.id ?? ""}|${top?.id ?? ""}|${bottom?.id ?? ""}|${shoe?.id ?? ""}`);

        const selected = [
          outer ? { slot: "outerwear" as const, item: outer } : null,
          top ? { slot: "tops" as const, item: top } : null,
          bottom ? { slot: "bottoms" as const, item: bottom } : null,
          shoe ? { slot: "shoes" as const, item: shoe } : null,
          accessory ? { slot: "accessories" as const, item: accessory } : null,
        ].filter(
          (entry): entry is { slot: GarmentCategory; item: WardrobeRecord } =>
            Boolean(entry)
        );

        if (selected.length > 0) {
          looks.push({
            id: `daily-${occasionToken}-${seed}-${idx + 1}`,
            occasion,
            reason_line: buildReasonLine(weather, occasion, Boolean(outer), idx),
            items: selected.map(({ slot, item }) => ({
              slot,
              wardrobe_item_id: item.id,
              display_label: (item.subcategory || item.name).toUpperCase(),
              name: item.name,
              dominant_hex: item.dominant_hex,
              image_path: item.flatlay_image_path || item.original_image_path,
            })),
          });
        }
      }
    }

    return jsonResponse({
      weather,
      occasion,
      exclusions,
      compromise_banner,
      looks,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Daily stylist service failed.";
    console.error("[daily-stylist] Error:", message);
    return jsonResponse({ error: message }, 500);
  }
});
