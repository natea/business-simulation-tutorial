import { Link, Route, Routes } from "react-router-dom";
import { SignalsPage } from "./pages/SignalsPage";
import { PredictionsPage } from "./pages/PredictionsPage";
import { BacktestingPage } from "./pages/BacktestingPage";
import { SimulationPage } from "./pages/SimulationPage";

export function App() {
  return (
    <div>
      <nav style={{ display: "flex", gap: 12, padding: 12, borderBottom: "1px solid #333" }}>
        <Link to="/signals">Signals</Link>
        <Link to="/predictions">Predictions</Link>
        <Link to="/backtesting">Backtesting</Link>
        <Link to="/simulation">Simulation</Link>
      </nav>

      <Routes>
        <Route path="/signals" element={<SignalsPage />} />
        <Route path="/predictions" element={<PredictionsPage />} />
        <Route path="/backtesting" element={<BacktestingPage />} />
        <Route path="/simulation" element={<SimulationPage />} />
        <Route path="*" element={<SignalsPage />} />
      </Routes>
    </div>
  );
}
