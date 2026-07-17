export default function Header({ activeTab, onTabChange, socketConnected }) {
  return (
    <header className="header">
      <div className="header-brand">
        <div className="header-logo">P</div>
        <div>
          <div className="header-title">PathMatrix</div>
          <div className="header-subtitle">Route Optimization Engine</div>
        </div>
      </div>

      <div className="header-tabs">
        <button
          id="tab-sightseeing"
          className={`tab-btn ${activeTab === "sightseeing" ? "active" : ""}`}
          onClick={() => onTabChange("sightseeing")}
        >
          Sightseeing Optimizer
        </button>
        <button
          id="tab-ridesharing"
          className={`tab-btn ${activeTab === "ridesharing" ? "active-violet" : ""}`}
          onClick={() => onTabChange("ridesharing")}
        >
          Dynamic Ride Sharing
        </button>
      </div>

      <div className="header-badge">
        <div className="socket-dot connected" style={{ background: socketConnected ? "var(--accent-teal)" : "var(--accent-rose)" }} />
        <span>{socketConnected ? "Live" : "Offline"}</span>
        <span style={{ color: "var(--text-muted)" }}>•</span>
        <span>IIT Dharwad</span>
      </div>
    </header>
  );
}
