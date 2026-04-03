# WeatherLens

A full-stack weather application I built using React, Node.js, and the NASA POWER API. It has two main features: predicting weather conditions for a future date and location, and visualizing how climate has evolved over the past 30+ years.

## Why I built this

I wanted to build something that goes beyond a standard weather app. Instead of just showing today's forecast, I wanted to answer questions like:

- What will the weather probably be like for an event I'm planning next summer?
- Has my city gotten hotter over the last 30 years?
- Where should I go if I want good weather for outdoor activities?

The NASA POWER API gave me access to decades of real satellite-derived climate data, which made this possible.

## Features

### Weather Prediction
- Search any city in the world with autocomplete (OpenStreetMap Nominatim)
- Pick a future date up to one year ahead
- Click directly on the map to select a location
- Get a comfort score (0–100) with heat, cold, rain, and discomfort probabilities
- 15-day temperature trend chart based on historical data
- Export results as JSON or CSV

### Climate Time Machine
- Compare temperature and precipitation between any two years (e.g. 1990 → 2024)
- Automatically detects warming, cooling, or stable trends
- Shows the exact temperature delta since the start year
- Annual bar and line charts with 30+ years of data
- Export yearly data as CSV

## Tech stack

**Frontend**
- React 19 + Vite
- React Leaflet (interactive map)
- Chart.js + react-chartjs-2 (data visualization)
- Framer Motion (animations)
- Lucide Icons

**Backend**
- Node.js + Express
- NASA POWER API (climate data)
- OpenStreetMap Nominatim (geocoding)

## Run locally

```bash
# Install dependencies
npm install

# Start frontend + backend simultaneously
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:5000

**Test the API manually:**

```bash
# Weather prediction
curl "http://localhost:5000/weather?lat=48.8566&lon=2.3522&date=2026-07-15"

# Climate Time Machine
curl "http://localhost:5000/climate?lat=48.8566&lon=2.3522&startYear=1990&endYear=2024"
```

## Project structure

```
├── src/
│   ├── components/
│   │   ├── Header.jsx           # Navigation between the two tabs
│   │   ├── WeatherRisk.jsx      # Weather prediction page
│   │   └── ClimateTimeMachine.jsx # Climate history page
│   ├── App.jsx                  # Root component with tab state
│   └── index.css                # Full design system (dark mode, glassmorphism)
├── back.js                      # Express API with /weather and /climate endpoints
└── vite.config.js
```

## Author

**Massinissa CHABANE**
