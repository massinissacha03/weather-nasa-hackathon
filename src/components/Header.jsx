import React from "react"
import { motion } from "framer-motion"
import { CloudSun, ThermometerSnowflake } from "lucide-react"

export default function Header({ activeTab, setActiveTab }) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <div className="header-brand">
          <img
            src="https://upload.wikimedia.org/wikipedia/commons/e/e5/NASA_logo.svg"
            alt="NASA"
            className="nasa-logo"
          />
          <div className="brand-text">
            <span className="brand-eyebrow">NASA POWER · Climate Analytics</span>
            <h1 className="brand-title">WeatherLens</h1>
          </div>
        </div>

        <nav className="tab-nav">
          {[
            { id: "weather", label: "Weather Risk", Icon: CloudSun },
            { id: "climate", label: "Climate Time Machine", Icon: ThermometerSnowflake },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              className={`tab-btn ${activeTab === id ? "active" : ""}`}
              onClick={() => setActiveTab(id)}
            >
              <Icon size={16} />
              <span>{label}</span>
              {activeTab === id && (
                <motion.div
                  className="tab-underline"
                  layoutId="tab-underline"
                  transition={{ type: "spring", stiffness: 500, damping: 35 }}
                />
              )}
            </button>
          ))}
        </nav>
      </div>
    </header>
  )
}
