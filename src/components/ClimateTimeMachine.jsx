import React, { useState, useRef, useEffect } from "react"
import {
  Chart as ChartJS,
  LineElement,
  BarElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler,
} from "chart.js"
import { Line, Bar } from "react-chartjs-2"
import { Search, MapPin, Loader2, TrendingUp, TrendingDown, Minus, ThermometerSun, CloudRain, BookOpen, AlertTriangle } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"

ChartJS.register(LineElement, BarElement, PointElement, CategoryScale, LinearScale, Tooltip, Legend, Filler)

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000"

function downloadCSV(data, filename = "climate.csv") {
  if (!data || data.length === 0) return
  const headers = Object.keys(data[0]).join(",")
  const rows = data.map((o) => Object.values(o).join(","))
  const csv = `${headers}\n${rows.join("\n")}`
  const blob = new Blob([csv], { type: "text/csv" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url; a.download = filename
  document.body.appendChild(a); a.click(); document.body.removeChild(a)
}

const CHART_OPTIONS_SHARED = {
  responsive: true,
  interaction: { mode: "index", intersect: false },
  plugins: { legend: { display: false }, tooltip: { backgroundColor: "rgba(15,23,42,0.95)", titleColor: "#94a3b8", bodyColor: "#e2e8f0", borderColor: "rgba(255,255,255,0.1)", borderWidth: 1 } },
  scales: {
    y: { grid: { color: "rgba(255,255,255,0.06)" }, ticks: { color: "#94a3b8" } },
    x: { grid: { color: "rgba(255,255,255,0.04)" }, ticks: { color: "#94a3b8", maxTicksLimit: 12 } },
  },
}

export default function ClimateTimeMachine() {
  const [location, setLocation] = useState({ name: "", latitude: null, longitude: null })
  const [startYear, setStartYear] = useState(1990)
  const [endYear, setEndYear] = useState(new Date().getFullYear() - 1)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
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
    setLocation({ name: s.display_name, latitude: parseFloat(s.lat), longitude: parseFloat(s.lon) })
    setSuggestions([]); setShowSuggestions(false)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (location.latitude == null) { setError("Please select a location"); return }
    if (startYear >= endYear) { setError("Start year must be before end year"); return }

    setLoading(true); setError(""); setResult(null)
    try {
      const res = await fetch(`${API_BASE_URL}/climate?lat=${location.latitude}&lon=${location.longitude}&startYear=${startYear}&endYear=${endYear}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Unable to fetch climate data")
      setResult(data)
    } catch (err) { setError(err.message) }
    finally { setLoading(false) }
  }

  // Charts
  const tempChartData = result ? {
    labels: result.yearly.map((y) => y.year),
    datasets: [{
      label: "Mean Temp (°C)",
      data: result.yearly.map((y) => y.meanTemp),
      borderColor: result.trend === "warming" ? "#ef4444" : result.trend === "cooling" ? "#3b82f6" : "#f59e0b",
      backgroundColor: result.trend === "warming" ? "rgba(239,68,68,0.1)" : result.trend === "cooling" ? "rgba(59,130,246,0.1)" : "rgba(245,158,11,0.1)",
      fill: true, tension: 0.4, pointRadius: 2,
    }],
  } : null

  const rainChartData = result ? {
    labels: result.yearly.map((y) => y.year),
    datasets: [{
      label: "Daily Rain (mm)",
      data: result.yearly.map((y) => y.meanRain),
      backgroundColor: "rgba(59,130,246,0.6)",
      borderColor: "#3b82f6",
      borderWidth: 1,
      borderRadius: 4,
    }],
  } : null

  const TrendIcon = result?.trend === "warming" ? TrendingUp : result?.trend === "cooling" ? TrendingDown : Minus
  const trendColor = result?.trend === "warming" ? "var(--red)" : result?.trend === "cooling" ? "#3b82f6" : "var(--amber)"
  const trendLabel = result?.trend === "warming" ? "Warming trend" : result?.trend === "cooling" ? "Cooling trend" : "Stable climate"

  return (
    <div className="page-content">
      {/* Explainer */}
      <motion.section className="glass-card ctm-hero" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <div className="ctm-hero-text">
          <h2>Climate Time Machine</h2>
          <p>Explore how temperature and precipitation have changed since 1990 for any location, using NASA POWER satellite data.</p>
        </div>
      </motion.section>

      {/* Form */}
      <motion.section className="glass-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <h2 className="section-title">Configure analysis</h2>
        <form onSubmit={handleSubmit} className="form">
          <div className="field-group" ref={searchRef}>
            <label className="field-label"><MapPin size={15} /> Location</label>
            <div className="input-wrap">
              <Search size={15} className="input-icon" />
              <input
                type="text"
                placeholder="Search a city or region..."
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

          <div className="year-range-row">
            <div className="field-group">
              <label className="field-label">From year</label>
              <input type="number" min={1984} max={endYear - 1} value={startYear} onChange={(e) => setStartYear(parseInt(e.target.value))} />
            </div>
            <div className="year-separator">→</div>
            <div className="field-group">
              <label className="field-label">To year</label>
              <input type="number" min={startYear + 1} max={new Date().getFullYear() - 1} value={endYear} onChange={(e) => setEndYear(parseInt(e.target.value))} />
            </div>
          </div>

          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? <><Loader2 className="spin" size={16} /> Loading climate data…</> : "Explore Climate History"}
          </button>
        </form>
      </motion.section>

      {/* Error */}
      <AnimatePresence>
        {error && (
          <motion.div className="alert-error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <AlertTriangle size={16} style={{ flexShrink: 0 }} /> {error}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Loading skeleton */}
      {loading && (
        <motion.div className="glass-card loading-note" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <Loader2 className="spin" size={28} />
          <p>Fetching {endYear - startYear} years of NASA climate data… this may take 15–30 seconds.</p>
        </motion.div>
      )}

      {/* Results */}
      <AnimatePresence>
        {result && (
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {/* Summary badges */}
            <section className="glass-card">
              <div className="result-head">
                <div>
                  <h2 className="section-title">Climate Analysis</h2>
                  <p className="result-meta">{result.location} · {result.startYear} – {result.endYear} · {result.yearly.length} years</p>
                </div>
                <div className="trend-badge" style={{ "--trend-color": trendColor }}>
                  <TrendIcon size={22} />
                  <span>{trendLabel}</span>
                </div>
              </div>

              <div className="delta-row">
                <div className="delta-chip">
                  <span className="delta-label">Temperature change</span>
                  <strong className="delta-value" style={{ color: result.deltaTemp > 0 ? "var(--red)" : result.deltaTemp < 0 ? "#3b82f6" : "var(--amber)" }}>
                    {result.deltaTemp > 0 ? "+" : ""}{result.deltaTemp} °C
                  </strong>
                  <span className="delta-period">since {result.startYear}</span>
                </div>
                <div className="delta-chip">
                  <span className="delta-label">Precipitation change</span>
                  <strong className="delta-value" style={{ color: result.deltaRain > 0 ? "#3b82f6" : "var(--amber)" }}>
                    {result.deltaRain > 0 ? "+" : ""}{(result.deltaRain * 10).toFixed(1)} mm/month
                  </strong>
                  <span className="delta-period">since {result.startYear}</span>
                </div>
              </div>
            </section>

            {/* Temperature chart */}
            <section className="glass-card">
              <h3 className="chart-title"><ThermometerSun size={16} className="chart-title-icon" />Annual Mean Temperature ({result.startYear} – {result.endYear})</h3>
              <p className="chart-subtitle">Annual average temperature in °C based on daily NASA readings</p>
              <div className="chart-wrap-lg">
                <Line data={tempChartData} options={CHART_OPTIONS_SHARED} />
              </div>
            </section>

            {/* Precipitation chart */}
            <section className="glass-card">
              <h3 className="chart-title"><CloudRain size={16} className="chart-title-icon" />Daily Precipitation Average ({result.startYear} – {result.endYear})</h3>
              <p className="chart-subtitle">Average daily rainfall (mm) per year</p>
              <div className="chart-wrap-lg">
                <Bar data={rainChartData} options={CHART_OPTIONS_SHARED} />
              </div>
            </section>

            {/* Interpretation */}
            <section className="glass-card interpretation-card">
              <h3 className="section-title"><BookOpen size={16} className="chart-title-icon" />What does this mean?</h3>
              <div className="interpretation-body">
                {result.trend === "warming" && (
                  <p>Over the past <strong>{result.endYear - result.startYear} years</strong>, <strong>{result.location.split(",")[0]}</strong> has experienced a temperature increase of <strong style={{ color: "var(--red)" }}>+{result.deltaTemp}°C</strong>. This is consistent with global warming trends observed worldwide by climate scientists.</p>
                )}
                {result.trend === "cooling" && (
                  <p>Over the past <strong>{result.endYear - result.startYear} years</strong>, <strong>{result.location.split(",")[0]}</strong> has seen a temperature decrease of <strong style={{ color: "#3b82f6" }}>{result.deltaTemp}°C</strong>. Local atmospheric patterns or ocean currents may be contributing factors.</p>
                )}
                {result.trend === "stable" && (
                  <p>Over the past <strong>{result.endYear - result.startYear} years</strong>, <strong>{result.location.split(",")[0]}</strong> has maintained a relatively stable temperature (change of <strong>{result.deltaTemp}°C</strong>). Year-to-year variability remains the primary driver of climate conditions.</p>
                )}
                <p className="data-source-note">Data source: NASA POWER (Prediction Of Worldwide Energy Resources) — satellite-derived meteorological parameters.</p>
              </div>
              <div className="export-row">
                <button className="btn-secondary" onClick={() => downloadCSV(result.yearly, `climate-${location.name.split(",")[0]}.csv`)}>↓ Export CSV</button>
              </div>
            </section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
