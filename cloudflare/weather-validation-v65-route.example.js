// Insert inside authenticated FOX Worker router, before fallback.
// Also allow GET /weather-model-forecasts-v64 in any earlier path allowlist.
// Reuse existing CORS response handling.
if (url.pathname === "/weather-model-forecasts-v64" && request.method === "GET") {
  const result = await env.DB.prepare(
    "SELECT target_date, model_id, issued_at, pv_before_16_kwh, pv_daily_kwh, conversion_version FROM weather_model_forecasts_v64 ORDER BY target_date DESC, issued_at DESC LIMIT 150"
  ).all();
  return Response.json({forecasts: result.results});
}
