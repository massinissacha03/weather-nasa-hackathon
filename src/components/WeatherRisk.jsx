import React, { useState, useRef, useEffect } from "react"
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from "react-leaflet"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png"
import markerIcon from "leaflet/dist/images/marker-icon.png"
import markerShadow from "leaflet/dist/images/marker-shadow.png"
import {
  Chart as ChartJS,
  LineElement,
  PointElement,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler,
} from "chart.js"
import { Line } from "react-chartjs-2"
import {
  Loader2, MapPin, Calendar, Search, CloudRain,
  ThermometerSun, Droplets, Flame, Snowflake, Wind, AlertTriangle,
} from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
})

ChartJS.register(LineElement, PointElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend, Filler)

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000"

function downloadJSON(data, filename = "weather.json") {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url; a.download = filename
  document.body.appendChild(a); a.click(); document.body.removeChild(a)
}

function downloadCSV(obj, filename = "weather.csv") {
  if (!Array.isArray(obj) || obj.length === 0) return
  const headers = Object.keys(obj[0]).join(",")
  const rows = obj.map((o) => Object.values(o).map((v) => (typeof v === "string" ? `"${v}"` : v)).join(","))
  const csv = `${headers}\n${rows.join("\n")}`
  const blob = new Blob([csv], { type: "text/csv" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url; a.download = filename
  document.body.appendChild(a); a.click(); document.body.removeChild(a)
}

const clamp = (v, min, max) => Math.max(min, Math.min(max, v))

const riskLabel = (v) => v >= 70 ? "High" : v >= 40 ? "Medium" : "Low"
const riskColor = (v) => v >= 70 ? "var(--red)" : v >= 40 ? "var(--amber)" : "var(--green)"

function computeComfortScore(result) {
  if (!result) return 0
  const risk = (
    (result.veryHotProbability || 0) * 0.3 +
    (result.veryColdProbability || 0) * 0.25 +
    (result.veryWetProbability || 0) * 0.25 +
    (result.veryUncomfortableProbability || 0) * 0.2
  )
  return Math.round(clamp(100 - risk, 0, 100))
}

function buildRecommendation(score) {
  if (score >= 75) return "Excellent window for outdoor activities."
  if (score >= 55) return "Good overall — plan with light weather precautions."
  if (score >= 35) return "Moderate conditions — prepare backup options."
  return "Challenging conditions — consider changing date or location."
}

function MapClickHandler({ onLocationSelect }) {
  useMapEvents({ click(e) { onLocationSelect(e.latlng.lat, e.latlng.lng) } })
  return null
}

export default function WeatherRisk() {
  const [location, setLocation] = useState({ name: "", latitude: null, longitude: null })
  const [date, setDate] = useState("")
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [markerPosition, setMarkerPosition] = useState([48.8566, 2.3522])
  const [suggestions, setSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const searchRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setShowSuggestions(false)
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const getMaxDate = () => {
    const today = new Date()
    return new Date(today.getFullYear() + 1, today.getMonth(), today.getDate()).toISOString().split("T")[0]
  }
  const getMinDate = () => new Date().toISOString().split("T")[0]

  const handleLocationChange = async (val) => {
    setLocation((prev) => ({ ...prev, name: val }))
    if (val.trim().length <= 2) { setSuggestions([]); setShowSuggestions(false); return }
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(val)}&limit=5`)
      const data = await res.json()
      setSuggestions(data || []); setShowSuggestions(true)
    } catch { setSuggestions([]); setShowSuggestions(false) }
  }

  const handleSuggestionSelect = (s) => {
    const lat = parseFloat(s.lat), lng = parseFloat(s.lon)
    setMarkerPosition([lat, lng])
    setLocation({ name: s.display_name, latitude: lat, longitude: lng })
    setSuggestions([]); setShowSuggestions(false)
  }

  const handleMapClick = (lat, lng) => {
    setMarkerPosition([lat, lng])
    setLocation({ name: `Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`, latitude: lat, longitude: lng })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (location.latitude == null || location.longitude == null) { setError("Please select a location"); return }
    if (!date) { setError("Please select a date"); return }
    setLoading(true); setError("")
    try {
      const res = await fetch(`${API_BASE_URL}/weather?lat=${location.latitude}&lon=${location.longitude}&date=${date}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Unable to fetch weather data")
      setResult(data)
    } catch (err) { setResult(null); setError(err.message) }
    finally { setLoading(false) }
  }

  const comfortScore = computeComfortScore(result)
  const recommendation = buildRecommendation(comfortScore)
  const scoreColor = comfortScore >= 75 ? "var(--green)" : comfortScore >= 55 ? "var(--amber)" : comfortScore >= 35 ? "var(--orange)" : "var(--red)"

  const lineData = result?.daily ? {
    labels: result.daily.map((d) => d.date.replace(/(\d{4})(\d{2})(\d{2})/, "$3/$2")),
    datasets: [{
      label: "Temperature (°C)",
      data: result.daily.map((d) => d.temperature),
      borderColor: "#f59e0b",
      backgroundColor: "rgba(245,158,11,0.12)",
      fill: true, tension: 0.4, pointRadius: 3, pointBackgroundColor: "#f59e0b",
    }],
  } : null

  const riskCards = result ? [
    { title: "Very Hot", value: result.veryHotProbability ?? 0, Icon: Flame },
    { title: "Very Cold", value: result.veryColdProbability ?? 0, Icon: Snowflake },
    { title: "Very Wet", value: result.veryWetProbability ?? 0, Icon: CloudRain },
    { title: "Uncomfortable", value: result.veryUncomfortableProbability ?? 0, Icon: Wind },
  ] : []

  return (
    <div className="page-content">
      {/* Hero banner */}
      <motion.div className="wr-hero" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
        <h2>Weather Prediction</h2>
        <p>Predict weather conditions for any location and future date using NASA POWER historical data.</p>
      </motion.div>

      {/* Form */}
      <motion.section className="glass-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
        <h2 className="section-title">Analyze a destination</h2>
        <form onSubmit={handleSubmit} className="form">
          <div className="field-group" ref={searchRef}>
            <label className="field-label"><MapPin size={15} /> Location</label>
            <div className="input-wrap">
              <Search size={15} className="input-icon" />
              <input
                type="text"
                placeholder="Search a city or address..."
                value={location.name}
                onChange={(e) => handleLocationChange(e.target.value)}
                onFocus={() => setShowSuggestions(suggestions.length > 0)}
              />
            </div>
            <AnimatePresence>
              {showSuggestions && suggestions.length > 0 && (
                <motion.div className="suggestions" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
                  {suggestions.map((s, i) => (
                    <button type="button" key={`${s.place_id}-${i}`} className="suggestion" onClick={() => handleSuggestionSelect(s)}>
                      <MapPin size={12} />{s.display_name}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="field-group">
            <label className="field-label"><Calendar size={15} /> Target Date</label>
            <input type="date" value={date} min={getMinDate()} max={getMaxDate()} onChange={(e) => setDate(e.target.value)} />
          </div>
          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? <><Loader2 className="spin" size={16} /> Analyzing…</> : "Run Analysis"}
          </button>
        </form>
      </motion.section>

      {/* Map */}
      <motion.section className="glass-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
        <h2 className="section-title">Select on map</h2>
        <div className="map-wrap">
          <MapContainer center={markerPosition} zoom={location.latitude != null ? 10 : 4} style={{ height: "100%", width: "100%" }} key={JSON.stringify(markerPosition)}>
            <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" attribution="© OpenStreetMap © CARTO" />
            <Marker position={markerPosition}>
              <Popup>{location.name || "Click to select a location"}</Popup>
            </Marker>
            <MapClickHandler onLocationSelect={handleMapClick} />
          </MapContainer>
        </div>
      </motion.section>

      {/* Error */}
      <AnimatePresence>
        {error && (
          <motion.div className="alert-error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <AlertTriangle size={16} style={{ flexShrink: 0 }} /> {error}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Results */}
      <AnimatePresence>
        {result && (
          <motion.section className="glass-card" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="result-head">
              <div>
                <h2 className="section-title">Risk Report</h2>
                <p className="result-meta">{result.location} · {result.reference_days_used} days used</p>
              </div>
              <div className="score-ring" style={{ "--score-color": scoreColor }}>
                <span>{comfortScore}</span>
                <small>Comfort</small>
              </div>
            </div>

            <div className="stats-row">
              {[
                { Icon: ThermometerSun, label: "Temperature", value: `${result.mean_temperature_C} °C` },
                { Icon: Droplets, label: "Humidity", value: `${result.mean_humidity_percent}%` },
                { Icon: CloudRain, label: "Precipitation", value: `${result.mean_rain_mm} mm` },
              ].map(({ Icon, label, value }) => (
                <div className="stat-chip" key={label}>
                  <Icon size={18} className="stat-icon" />
                  <div><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong></div>
                </div>
              ))}
            </div>

            <p className="recommendation">{recommendation}</p>

            <div className="risk-grid">
              {riskCards.map((risk) => (
                <article className="risk-card" key={risk.title}>
                  <div className="risk-header">
                    <span className="risk-card-label"><risk.Icon size={14} style={{ color: riskColor(risk.value) }} />{risk.title}</span>
                    <strong style={{ color: riskColor(risk.value) }}>{risk.value}%</strong>
                  </div>
                  <div className="risk-bar-bg">
                    <motion.div
                      className="risk-bar-fill"
                      style={{ background: riskColor(risk.value) }}
                      initial={{ width: 0 }}
                      animate={{ width: `${risk.value}%` }}
                      transition={{ duration: 0.8, ease: "easeOut" }}
                    />
                  </div>
                  <p className="risk-label-text">{riskLabel(risk.value)} probability</p>
                </article>
              ))}
            </div>

            {lineData && (
              <div className="chart-wrap">
                <h3 className="chart-title">15-day temperature trend (same period, last year)</h3>
                <Line data={lineData} options={{ responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: false, grid: { color: "rgba(255,255,255,0.07)" }, ticks: { color: "#94a3b8" } }, x: { grid: { color: "rgba(255,255,255,0.05)" }, ticks: { color: "#94a3b8" } } } }} />
              </div>
            )}

            <div className="export-row">
              <button className="btn-secondary" onClick={() => downloadJSON(result, "weather-report.json")}>↓ JSON</button>
              <button className="btn-secondary" onClick={() => downloadCSV(result.daily, "weather-report.csv")}>↓ CSV</button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  )
}
