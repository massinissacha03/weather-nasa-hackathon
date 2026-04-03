const express = require("express");
const fetch = (...args) => import("node-fetch").then(({ default: fetch }) => fetch(...args));
const cors = require("cors");

const app = express();
app.use(cors());

app.get("/", (_req, res) => {
  res.json({ status: "ok", message: "NASA Weather API is running" });
});

// --- Weather probability calculation ---
function calculateWeatherProbability(temperature, humidity, precipitation, latitude, month) {
  let wetProbability = 0;
  let hotProbability = 0;
  let coldProbability = 0;
  let uncomfortableProbability = 0;

  if (temperature >= 35) hotProbability = 90;
  else if (temperature >= 32) hotProbability = 70;
  else if (temperature >= 30) hotProbability = 50;

  if (temperature <= -5) coldProbability = 90;
  else if (temperature <= 0) coldProbability = 70;
  else if (temperature <= 5) coldProbability = 50;

  if (temperature >= 32 && humidity >= 60) uncomfortableProbability = 90;
  else if (temperature >= 28 && humidity >= 70) uncomfortableProbability = 75;
  else if (temperature >= 25 && humidity >= 60) uncomfortableProbability = 50;

  if (precipitation >= 15) wetProbability += 85;
  else if (precipitation >= 5) wetProbability += 50;
  else if (precipitation >= 1) wetProbability += 20;

  if (month >= 10 || month <= 3) {
    if (latitude > 0) wetProbability += 15;
  } else {
    if (latitude <= 0) wetProbability += 15;
  }

  return {
    hotProbability: Math.min(hotProbability, 95),
    coldProbability: Math.min(coldProbability, 95),
    wetProbability: Math.min(wetProbability, 95),
    uncomfortableProbability: Math.min(uncomfortableProbability, 95),
  };
}

// --- Weather Risk endpoint ---
app.get("/weather", async (req, res) => {
  const { lat, lon, date } = req.query;

  if (!date || !lat || !lon) {
    return res.status(400).json({ error: "Date, latitude, and longitude are required" });
  }

  try {
    const latitude = parseFloat(lat);
    const longitude = parseFloat(lon);
    const targetDate = new Date(date);
    const month = targetDate.getMonth() + 1;

    let locationName;
    try {
      const geoResponse = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`,
        { headers: { "User-Agent": "NASA-Weather-App/1.0" } }
      );
      const geoData = await geoResponse.json();
      locationName = geoData.display_name || `Location (${latitude.toFixed(2)}, ${longitude.toFixed(2)})`;
    } catch {
      locationName = `Location (${latitude.toFixed(2)}, ${longitude.toFixed(2)})`;
    }

    const targetDatePreviousYear = new Date(targetDate);
    targetDatePreviousYear.setFullYear(targetDate.getFullYear() - 1);

    const startDate = new Date(targetDatePreviousYear);
    startDate.setDate(startDate.getDate() - 7);
    const endDate = new Date(targetDatePreviousYear);
    endDate.setDate(endDate.getDate() + 7);

    const formatDate = (d) => d.toISOString().slice(0, 10).replace(/-/g, "");
    const formattedStartDate = formatDate(startDate);
    const formattedEndDate = formatDate(endDate);

    const nasaUrl = `https://power.larc.nasa.gov/api/temporal/daily/point?parameters=PRECTOTCORR,T2M,RH2M&community=AG&longitude=${longitude}&latitude=${latitude}&start=${formattedStartDate}&end=${formattedEndDate}&format=JSON`;

    const nasaResponse = await fetch(nasaUrl);
    if (!nasaResponse.ok) throw new Error(`NASA API error: ${nasaResponse.status}`);
    const nasaData = await nasaResponse.json();

    if (!nasaData.properties || !nasaData.properties.parameter) {
      return res.status(404).json({ error: "No weather data available for this location" });
    }

    const params = nasaData.properties.parameter;
    const dates = Object.keys(params.PRECTOTCORR || {}).sort();

    let totalRain = 0, totalTemp = 0, totalHumidity = 0, validDayCount = 0;
    const dailyData = [];

    dates.forEach(d => {
      const temp = params.T2M[d];
      const rh = params.RH2M[d];
      const rain = params.PRECTOTCORR[d];

      if (temp !== -999 && rh !== -999 && rain !== -999) {
        totalTemp += temp;
        totalHumidity += rh;
        totalRain += rain;
        validDayCount++;

        const dayProb = calculateWeatherProbability(temp, rh, rain, latitude, month);
        dailyData.push({
          date: d,
          temperature: temp,
          humidity: rh,
          rain,
          veryHotProbability: Math.round(dayProb.hotProbability),
          veryColdProbability: Math.round(dayProb.coldProbability),
          veryWetProbability: Math.round(dayProb.wetProbability),
          veryUncomfortableProbability: Math.round(dayProb.uncomfortableProbability),
        });
      }
    });

    if (validDayCount === 0) {
      return res.status(404).json({ error: "No valid weather data found for the selected period" });
    }

    const meanRain = totalRain / validDayCount;
    const meanTemperature = totalTemp / validDayCount;
    const meanHumidity = totalHumidity / validDayCount;

    const probabilityResults = calculateWeatherProbability(meanTemperature, meanHumidity, meanRain, latitude, month);
    const referencePeriod = `${formattedStartDate} to ${formattedEndDate}`;

    res.json({
      location: locationName,
      latitude,
      longitude,
      reference_period: referencePeriod,
      reference_days_used: validDayCount,
      mean_rain_mm: parseFloat(meanRain.toFixed(2)),
      mean_temperature_C: parseFloat(meanTemperature.toFixed(1)),
      mean_humidity_percent: parseFloat(meanHumidity.toFixed(1)),
      veryHotProbability: Math.round(probabilityResults.hotProbability),
      veryColdProbability: Math.round(probabilityResults.coldProbability),
      veryWetProbability: Math.round(probabilityResults.wetProbability),
      veryUncomfortableProbability: Math.round(probabilityResults.uncomfortableProbability),
      daily: dailyData,
    });

  } catch (err) {
    console.error("Server error:", err);
    res.status(500).json({ error: "Error fetching weather data", details: err.message });
  }
});

// --- Climate Time Machine endpoint ---
// Fetches annual averages (summer: June-August) for each year from startYear to endYear
app.get("/climate", async (req, res) => {
  const { lat, lon, startYear, endYear } = req.query;

  if (!lat || !lon) {
    return res.status(400).json({ error: "Latitude and longitude are required" });
  }

  const latitude = parseFloat(lat);
  const longitude = parseFloat(lon);
  const start = parseInt(startYear) || 1990;
  const end = parseInt(endYear) || new Date().getFullYear() - 1;

  if (start >= end || end - start > 60) {
    return res.status(400).json({ error: "Invalid year range (max 60 years)" });
  }

  try {
    // Resolve location name
    let locationName = `Location (${latitude.toFixed(2)}, ${longitude.toFixed(2)})`;
    try {
      const geoResponse = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`,
        { headers: { "User-Agent": "NASA-Weather-App/1.0" } }
      );
      const geoData = await geoResponse.json();
      locationName = geoData.address?.city
        || geoData.address?.town
        || geoData.address?.village
        || geoData.display_name
        || locationName;
    } catch { /* keep default */ }

    // Fetch full date range in one NASA POWER call (more efficient)
    // Use annual data: Jan 1 of startYear to Dec 31 of endYear
    const formattedStart = `${start}0101`;
    const formattedEnd = `${end}1231`;

    const nasaUrl = `https://power.larc.nasa.gov/api/temporal/daily/point?parameters=PRECTOTCORR,T2M,RH2M&community=AG&longitude=${longitude}&latitude=${latitude}&start=${formattedStart}&end=${formattedEnd}&format=JSON`;

    const nasaResponse = await fetch(nasaUrl);
    if (!nasaResponse.ok) throw new Error(`NASA API error: ${nasaResponse.status}`);
    const nasaData = await nasaResponse.json();

    if (!nasaData.properties || !nasaData.properties.parameter) {
      return res.status(404).json({ error: "No climate data available for this location" });
    }

    const params = nasaData.properties.parameter;
    const allDates = Object.keys(params.T2M || {}).sort();

    // Group by year and compute annual averages
    const yearMap = {};
    allDates.forEach(d => {
      const year = parseInt(d.substring(0, 4));
      const temp = params.T2M[d];
      const rh = params.RH2M[d];
      const rain = params.PRECTOTCORR[d];

      if (temp === -999 || rh === -999 || rain === -999) return;
      if (!yearMap[year]) yearMap[year] = { temps: [], rains: [], humidities: [] };
      yearMap[year].temps.push(temp);
      yearMap[year].rains.push(rain);
      yearMap[year].humidities.push(rh);
    });

    const yearly = Object.entries(yearMap)
      .map(([year, data]) => ({
        year: parseInt(year),
        meanTemp: parseFloat((data.temps.reduce((a, b) => a + b, 0) / data.temps.length).toFixed(2)),
        meanRain: parseFloat((data.rains.reduce((a, b) => a + b, 0) / data.rains.length).toFixed(3)),
        meanHumidity: parseFloat((data.humidities.reduce((a, b) => a + b, 0) / data.humidities.length).toFixed(1)),
        daysOfData: data.temps.length,
      }))
      .filter(y => y.daysOfData >= 300) // Only include full years
      .sort((a, b) => a.year - b.year);

    if (yearly.length < 2) {
      return res.status(404).json({ error: "Not enough yearly data for the selected range" });
    }

    const first = yearly[0];
    const last = yearly[yearly.length - 1];
    const deltaTemp = parseFloat((last.meanTemp - first.meanTemp).toFixed(2));
    const deltaRain = parseFloat((last.meanRain - first.meanRain).toFixed(3));

    let trend;
    if (deltaTemp > 0.5) trend = "warming";
    else if (deltaTemp < -0.5) trend = "cooling";
    else trend = "stable";

    res.json({
      location: locationName,
      latitude,
      longitude,
      startYear: first.year,
      endYear: last.year,
      deltaTemp,
      deltaRain,
      trend,
      yearly,
    });

  } catch (err) {
    console.error("Climate endpoint error:", err);
    res.status(500).json({ error: "Error fetching climate data", details: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`✅ Server running on http://localhost:${PORT}`));
