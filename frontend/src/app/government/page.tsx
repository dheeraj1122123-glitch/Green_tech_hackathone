"use client";

import Navbar from "@/components/Navbar";
import { useState } from "react";
import { motion } from "framer-motion";
import { 
  Building2, Leaf, Trash2, ShieldAlert, BarChart3, 
  MapPin, Calendar, TrendingUp, AlertTriangle, ArrowUpRight
} from "lucide-react";
import { Line, Bar, Pie } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

export default function GovernmentDashboard() {
  const [timeRange, setTimeRange] = useState("monthly"); // weekly, monthly, yearly

  // Carbon Saved Trend Line Chart Data
  const carbonTrendData = {
    labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"],
    datasets: [
      {
        label: "CO2 Offset (Tons)",
        data: [4.2, 5.8, 7.1, 9.4, 11.2, 12.8, 14.5, 16.2],
        borderColor: "#10b981",
        backgroundColor: "rgba(16, 185, 129, 0.08)",
        tension: 0.4,
        fill: true,
      }
    ]
  };

  // Waste Categories Bar Chart Data
  const wasteCategoriesData = {
    labels: ["Plastic", "Paper", "Cardboard", "Metal", "Glass", "Organic", "E-Waste"],
    datasets: [
      {
        label: "Recycled (Tons)",
        data: [12.4, 8.2, 5.1, 3.4, 2.8, 14.1, 1.2],
        backgroundColor: "rgba(75, 141, 101, 0.75)",
        borderColor: "#4b8d65",
        borderWidth: 1,
        borderRadius: 8,
      }
    ]
  };

  // Smart Bin Fill Levels distribution
  const binDistributionData = {
    labels: ["Empty (<30%)", "Partially Filled (30-80%)", "Full / Critical (>80%)"],
    datasets: [
      {
        data: [450, 620, 170],
        backgroundColor: ["#10b981", "#f59e0b", "#ef4444"],
        borderWidth: 0,
      }
    ]
  };

  // Simulated Municipal Hotspots
  const hotspots = [
    { location: "Central Square Street Market", coordinate: "12.9716, 77.5946", severity: "High (Littering)", alerts: 24, trend: "+12% this week" },
    { location: "Lakefront Promenade Area C", coordinate: "12.9750, 77.5990", severity: "Medium (Organic Overflow)", alerts: 14, trend: "-5% this week" },
    { location: "Industrial Valley dumping zone", coordinate: "12.9680, 77.5910", severity: "Critical (Hazardous/E-waste)", alerts: 45, trend: "+30% this week" },
    { location: "Metro Transit Exit 3 walkway", coordinate: "12.9620, 77.5850", severity: "Low (Paper cups)", alerts: 8, trend: "Stable" }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#07140e]">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 flex flex-col gap-8">
        
        {/* HEADER SECTION */}
        <section className="glass-panel p-6 rounded-[28px] border-forest-500/10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-bold text-forest-400 uppercase tracking-widest">Digital Twin Intelligence</span>
            <h2 className="text-2xl font-extrabold text-white font-outfit">Municipal Analytics Portal</h2>
            <p className="text-xs text-gray-300">Oversee city-wide environmental telemetry, track recycling KPIs, and monitor waste-segregation statistics.</p>
          </div>

          <div className="flex gap-2 bg-forest-950/60 p-1.5 rounded-2xl border border-forest-500/25">
            {["weekly", "monthly", "yearly"].map((range) => (
              <button
                key={range}
                onClick={() => setTimeRange(range)}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all ${
                  timeRange === range
                    ? "bg-forest-500 text-white shadow-md"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                {range}
              </button>
            ))}
          </div>
        </section>

        {/* METRICS ROW */}
        <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="glass-panel p-6 rounded-3xl border-forest-500/10 hover:border-forest-500/25 transition-all">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block">Carbon reduction</span>
            <div className="flex justify-between items-end mt-2">
              <span className="text-3xl font-extrabold text-emerald-400 font-outfit">16.2 Tons</span>
              <span className="text-xs text-emerald-400 font-bold flex items-center mb-1">
                <TrendingUp className="w-3.5 h-3.5 mr-0.5" />
                +14%
              </span>
            </div>
            <p className="text-[10px] text-gray-300 mt-2">Equivalent to removing 4.2 cars off roads yearly</p>
          </div>

          <div className="glass-panel p-6 rounded-3xl border-forest-500/10 hover:border-forest-500/25 transition-all">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block">Smart Bin Overflow rate</span>
            <div className="flex justify-between items-end mt-2">
              <span className="text-3xl font-extrabold text-yellow-400 font-outfit">8.4%</span>
              <span className="text-xs text-forest-400 font-bold flex items-center mb-1">
                -2% decrease
              </span>
            </div>
            <p className="text-[10px] text-gray-300 mt-2">Driven by smart route optimization algorithms</p>
          </div>

          <div className="glass-panel p-6 rounded-3xl border-forest-500/10 hover:border-forest-500/25 transition-all">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block">Citizen Participation</span>
            <div className="flex justify-between items-end mt-2">
              <span className="text-3xl font-extrabold text-blue-400 font-outfit">42.5K</span>
              <span className="text-xs text-blue-400 font-bold flex items-center mb-1">
                +8.2%
              </span>
            </div>
            <p className="text-[10px] text-gray-300 mt-2">Active accounts claiming credits monthly</p>
          </div>

          <div className="glass-panel p-6 rounded-3xl border-forest-500/10 hover:border-forest-500/25 transition-all">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block">Eco-credits Redeemed</span>
            <div className="flex justify-between items-end mt-2">
              <span className="text-3xl font-extrabold text-purple-400 font-outfit">185.2K</span>
              <span className="text-[10px] text-gray-400 mb-1">Credits total</span>
            </div>
            <p className="text-[10px] text-gray-300 mt-2">94% exchange rate for ecological certifications</p>
          </div>
        </section>

        {/* ANALYTICS CHARTS GRID */}
        <section className="grid lg:grid-cols-12 gap-8">
          
          {/* Carbon Offset Trend */}
          <div className="lg:col-span-8 glass-panel p-6 rounded-[32px] border-forest-500/10 flex flex-col justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4 block">Cumulative Carbon Reduction (Monthly Growth)</span>
            <div className="h-[250px] flex justify-center items-center">
              <Line data={carbonTrendData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }} />
            </div>
          </div>

          {/* Smart Bin Status Distribution */}
          <div className="lg:col-span-4 glass-panel p-6 rounded-[32px] border-forest-500/10 flex flex-col justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4 block">City Smart Bin Telemetry Split</span>
            <div className="h-[180px] flex justify-center items-center">
              <Pie data={binDistributionData} options={{ responsive: true, maintainAspectRatio: false }} />
            </div>
            <p className="text-[10px] text-center text-gray-300 mt-4 leading-normal">
              1,240 bins deployed. 170 bins require collection within the next 4 hours.
            </p>
          </div>

        </section>

        <section className="grid lg:grid-cols-12 gap-8">
          
          {/* Waste category volumes */}
          <div className="lg:col-span-7 glass-panel p-6 rounded-[32px] border-forest-500/10">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4 block">Recycled waste volume (By Material Category)</span>
            <div className="h-[250px]">
              <Bar data={wasteCategoriesData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }} />
            </div>
          </div>

          {/* Hotspot tracking */}
          <div className="lg:col-span-5 glass-panel p-6 rounded-[32px] border-forest-500/10 flex flex-col gap-4">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">Littering & Dumping Hotspots (GIS logs)</span>
            
            <div className="flex flex-col gap-3 max-h-[250px] overflow-y-auto pr-1">
              {hotspots.map((spot, idx) => (
                <div key={idx} className="bg-forest-950/30 border border-forest-500/15 p-4 rounded-2xl flex justify-between items-center hover:border-forest-500/25 transition-all">
                  <div className="flex flex-col gap-1">
                    <span className="font-bold text-white text-xs font-outfit leading-tight">{spot.location}</span>
                    <span className="text-[9px] text-gray-400 font-mono flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-forest-400" />
                      {spot.coordinate}
                    </span>
                  </div>

                  <div className="flex flex-col items-end gap-1 text-[10px]">
                    <span className={`font-bold px-2 py-0.5 rounded-lg ${
                      spot.severity.includes("High") || spot.severity.includes("Critical")
                        ? "bg-red-950/50 text-red-300 border border-red-500/20"
                        : "bg-yellow-950/50 text-yellow-300 border border-yellow-500/20"
                    }`}>
                      {spot.alerts} Alerts
                    </span>
                    <span className="text-[9px] text-gray-400">{spot.trend}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </section>

      </main>
    </div>
  );
}
