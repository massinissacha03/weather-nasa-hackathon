import React, { useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import Header from "./components/Header"
import WeatherRisk from "./components/WeatherRisk"
import ClimateTimeMachine from "./components/ClimateTimeMachine"
import "./index.css"

export default function App() {
  const [activeTab, setActiveTab] = useState("weather")

  return (
    <div className="app-root">
      <Header activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="main-container">
        <AnimatePresence mode="wait">
          {activeTab === "weather" && (
            <motion.div
              key="weather"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3 }}
            >
              <WeatherRisk />
            </motion.div>
          )}
          {activeTab === "climate" && (
            <motion.div
              key="climate"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
            >
              <ClimateTimeMachine />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="site-footer-bottom">
        <p>Designed & developed by <strong>Massinissa CHABANE</strong></p>
        <p>Powered by <span className="footer-accent">NASA POWER API</span> · React · Vite</p>
      </footer>
    </div>
  )
}
