"use client";

import Navbar from "@/components/Navbar";
import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { 
  Database, Radio, Flame, Trash2, Cpu, Eye, Zap, 
  Droplet, AlertTriangle, Lightbulb, Thermometer, Wind
} from "lucide-react";

export default function SmartBinsSimulator() {
  // Dustbin states
  const [binTelemetry, setBinTelemetry] = useState({
    fill_level: 42.0,
    weight: 12.4,
    temperature: 26.5,
    humidity: 52.0,
    smoke_level: 15.0,
    gas_level: 10.0,
    pir_motion: false
  });
  const [binStatus, setBinStatus] = useState("online");
  const [hoursToOverflow, setHoursToOverflow] = useState(24.0);
  const [wsConnected, setWsConnected] = useState(false);
  
  // Building states
  const [buildingTelemetry, setBuildingTelemetry] = useState({
    building_name: "Block A",
    water_flow: 4.5,
    electricity_usage: 8.2,
    lights_on: 4,
    fans_on: 5,
    ac_on: 2,
    equipment_on: 1
  });
  const [buildingPrediction, setBuildingPrediction] = useState({
    electricity: 5904.0,
    water: 19440.0,
    carbon: 5018.4,
    wastage_risk: "Low"
  });

  const ws = useRef<WebSocket | null>(null);

  // WebSocket Connection for Bins
  useEffect(() => {
    connectWebSocket();
    return () => {
      if (ws.current) ws.current.close();
    };
  }, []);

  const connectWebSocket = () => {
    try {
      const socketUrl = `ws://127.0.0.1:8000/api/v1/bins/ws/1`;
      ws.current = new WebSocket(socketUrl);

      ws.current.onopen = () => {
        setWsConnected(true);
        console.log("WebSocket connected to Smart Bin telemetry server");
        sendTelemetry(binTelemetry);
      };

      ws.current.onmessage = (event) => {
        const data = JSON.parse(event.data);
        setBinStatus(data.status);
        setHoursToOverflow(data.hours_to_overflow);
      };

      ws.current.onclose = () => {
        setWsConnected(false);
        console.log("WebSocket disconnected. Running in standalone local simulation.");
        // Try to reconnect every 10 seconds
        setTimeout(connectWebSocket, 10000);
      };
    } catch (e) {
      setWsConnected(false);
    }
  };

  const sendTelemetry = (telemetryData: typeof binTelemetry) => {
    if (ws.current && ws.current.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify(telemetryData));
    } else {
      // Local state calculations if WebSocket is offline
      let status = "online";
      if (telemetryData.smoke_level > 200 || telemetryData.temperature > 50) {
        status = "critical";
      } else if (telemetryData.fill_level >= 85) {
        status = "full";
      }
      setBinStatus(status);
      
      const fill_rate = 2.5; // percent per hour
      const hrs = Math.max(0.0, (100.0 - telemetryData.fill_level) / fill_rate);
      setHoursToOverflow(parseFloat(hrs.toFixed(1)));
    }
  };

  // Telemetry updates
  const handleBinSliderChange = (key: keyof typeof binTelemetry, value: number | boolean) => {
    const updated = { ...binTelemetry, [key]: value };
    setBinTelemetry(updated);
    sendTelemetry(updated);
  };

  const handleBuildingSliderChange = (key: keyof typeof buildingTelemetry, value: number) => {
    const updated = { ...buildingTelemetry, [key]: value };
    // @ts-ignore
    setBuildingTelemetry(updated);
    
    // Simulate predictions locally based on inputs
    const monthlyElec = value * 24 * 30 * (updated.lights_on * 0.1 + updated.ac_on * 1.5 + 1.0);
    const monthlyWater = updated.water_flow * 60 * 24 * 30;
    const carbon = monthlyElec * 0.85;
    
    setBuildingPrediction({
      electricity: parseFloat(monthlyElec.toFixed(1)),
      water: parseFloat(monthlyWater.toFixed(1)),
      carbon: parseFloat(carbon.toFixed(1)),
      wastage_risk: updated.water_flow > 12.0 || updated.lights_on > 8 ? "High" : "Low"
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#07140e]">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 grid lg:grid-cols-12 gap-8">
        
        {/* SIMULATOR INFO SECTION */}
        <section className="lg:col-span-12 glass-panel p-6 rounded-[28px] border-forest-500/10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-bold text-forest-400 uppercase tracking-widest">Hardware Emulation Deck</span>
            <h2 className="text-2xl font-extrabold text-white font-outfit">IoT Smart City Simulator</h2>
            <p className="text-xs text-gray-300">Simulate sensory signals sent from ESP32 or Raspberry Pi edge boards to review how dashboards respond dynamically.</p>
          </div>

          <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-forest-950/60 border border-forest-500/25 text-xs font-bold font-mono">
            <Radio className={`w-4 h-4 ${wsConnected ? "text-forest-400 animate-pulse" : "text-red-500"}`} />
            <span>Telemetry Link: {wsConnected ? "CONNECTED" : "OFFLINE FALLBACK"}</span>
          </div>
        </section>

        {/* INTERACTIVE COLUMN 1: SMART DUSTBIN */}
        <div className="lg:col-span-6 flex flex-col gap-6">
          <div className="glass-panel p-6 rounded-[32px] border-forest-500/10 flex flex-col gap-6">
            <div className="flex items-center gap-3 border-b border-forest-500/15 pb-4">
              <div className="p-3 bg-forest-900 border border-forest-500/30 rounded-xl text-forest-400">
                <Cpu className="w-6 h-6" />
              </div>
              <div className="flex flex-col">
                <span className="font-extrabold text-white text-base font-outfit">Smart Bin Telemetry (Bin ID: 01)</span>
                <span className="text-xs text-gray-400">Emulate ultrasonic and weight sensors</span>
              </div>
            </div>

            {/* Sliders */}
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <div className="flex justify-between text-xs font-bold text-gray-300">
                  <span>Fill Level (Ultrasonic Depth)</span>
                  <span className="text-forest-400 font-mono">{binTelemetry.fill_level}%</span>
                </div>
                <input 
                  type="range" min="0" max="100" step="1" 
                  value={binTelemetry.fill_level} 
                  onChange={(e) => handleBinSliderChange("fill_level", parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-forest-950 rounded-lg appearance-none cursor-pointer accent-forest-500"
                />
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex justify-between text-xs font-bold text-gray-300">
                  <span>Bin Weight (Weight Sensor)</span>
                  <span className="text-forest-400 font-mono">{binTelemetry.weight} kg</span>
                </div>
                <input 
                  type="range" min="0" max="50" step="0.5" 
                  value={binTelemetry.weight} 
                  onChange={(e) => handleBinSliderChange("weight", parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-forest-950 rounded-lg appearance-none cursor-pointer accent-forest-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs font-bold text-gray-300">
                    <span>Temp</span>
                    <span className="text-forest-400 font-mono">{binTelemetry.temperature}&deg;C</span>
                  </div>
                  <input 
                    type="range" min="-10" max="70" step="0.5" 
                    value={binTelemetry.temperature} 
                    onChange={(e) => handleBinSliderChange("temperature", parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-forest-950 rounded-lg appearance-none cursor-pointer accent-forest-500"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs font-bold text-gray-300">
                    <span>Humidity</span>
                    <span className="text-forest-400 font-mono">{binTelemetry.humidity}%</span>
                  </div>
                  <input 
                    type="range" min="0" max="100" step="1" 
                    value={binTelemetry.humidity} 
                    onChange={(e) => handleBinSliderChange("humidity", parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-forest-950 rounded-lg appearance-none cursor-pointer accent-forest-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs font-bold text-gray-300">
                    <span>Smoke Level (MQ-2)</span>
                    <span className="text-forest-400 font-mono">{binTelemetry.smoke_level} ppm</span>
                  </div>
                  <input 
                    type="range" min="0" max="500" step="10" 
                    value={binTelemetry.smoke_level} 
                    onChange={(e) => handleBinSliderChange("smoke_level", parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-forest-950 rounded-lg appearance-none cursor-pointer accent-forest-500"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs font-bold text-gray-300">
                    <span>Gas Level (MQ-135)</span>
                    <span className="text-forest-400 font-mono">{binTelemetry.gas_level} ppm</span>
                  </div>
                  <input 
                    type="range" min="0" max="300" step="5" 
                    value={binTelemetry.gas_level} 
                    onChange={(e) => handleBinSliderChange("gas_level", parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-forest-950 rounded-lg appearance-none cursor-pointer accent-forest-500"
                  />
                </div>
              </div>

              {/* PIR lid switch */}
              <div className="flex items-center justify-between bg-forest-950/40 border border-forest-500/15 p-4 rounded-2xl mt-2">
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-white">PIR Motion Sensor (Lid Control)</span>
                  <span className="text-[10px] text-gray-400">Simulate a citizen approaching the bin</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleBinSliderChange("pir_motion", !binTelemetry.pir_motion)}
                  className={`w-12 h-6 rounded-full p-1 transition-colors ${binTelemetry.pir_motion ? "bg-forest-500" : "bg-gray-700"}`}
                >
                  <div className={`w-4 h-4 rounded-full bg-white transition-transform ${binTelemetry.pir_motion ? "translate-x-6" : ""}`} />
                </button>
              </div>
            </div>

            {/* Simulated Bin View */}
            <div className="bg-forest-950/60 border border-forest-500/25 p-5 rounded-3xl flex items-center justify-between">
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Device Response State</span>
                <span className={`text-sm font-extrabold flex items-center gap-1.5 ${
                  binStatus === "online" ? "text-forest-400" : binStatus === "full" ? "text-yellow-400" : "text-red-500"
                }`}>
                  {binStatus === "online" ? "ONLINE" : binStatus === "full" ? "BIN FULL ALERT" : "CRITICAL HAZARD!"}
                </span>
                <span className="text-xs text-gray-300">
                  {binTelemetry.pir_motion ? "Automatic Lid Opened (Voice Assistant: 'Hello! Place plastic or paper inside.')" : "Lid Closed"}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-gray-400 block font-bold uppercase">Time to overflow</span>
                <span className="text-lg font-extrabold text-white font-mono">{hoursToOverflow} Hrs</span>
              </div>
            </div>
          </div>
        </div>

        {/* INTERACTIVE COLUMN 2: SMART BUILDING */}
        <div className="lg:col-span-6 flex flex-col gap-6">
          <div className="glass-panel p-6 rounded-[32px] border-forest-500/10 flex flex-col gap-6">
            <div className="flex items-center gap-3 border-b border-forest-500/15 pb-4">
              <div className="p-3 bg-forest-900 border border-forest-500/30 rounded-xl text-forest-400">
                <Wind className="w-6 h-6" />
              </div>
              <div className="flex flex-col">
                <span className="font-extrabold text-white text-base font-outfit">Resource Telemetry (Main Hub)</span>
                <span className="text-xs text-gray-400">Simulate energy & flow rate indicators</span>
              </div>
            </div>

            {/* Sliders */}
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <div className="flex justify-between text-xs font-bold text-gray-300">
                  <span>Water Flow Rate (Leak Sensor)</span>
                  <span className="text-forest-400 font-mono">{buildingTelemetry.water_flow} L/min</span>
                </div>
                <input 
                  type="range" min="0" max="25" step="0.5" 
                  value={buildingTelemetry.water_flow} 
                  onChange={(e) => handleBuildingSliderChange("water_flow", parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-forest-950 rounded-lg appearance-none cursor-pointer accent-forest-500"
                />
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex justify-between text-xs font-bold text-gray-300">
                  <span>Average Load (Wattage Meter)</span>
                  <span className="text-forest-400 font-mono">{buildingTelemetry.electricity_usage} kW</span>
                </div>
                <input 
                  type="range" min="0" max="20" step="0.2" 
                  value={buildingTelemetry.electricity_usage} 
                  onChange={(e) => handleBuildingSliderChange("electricity_usage", parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-forest-950 rounded-lg appearance-none cursor-pointer accent-forest-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs font-bold text-gray-300">
                    <span>Lights ON</span>
                    <span className="text-forest-400 font-mono">{buildingTelemetry.lights_on}</span>
                  </div>
                  <input 
                    type="range" min="0" max="15" step="1" 
                    value={buildingTelemetry.lights_on} 
                    onChange={(e) => handleBuildingSliderChange("lights_on", parseInt(e.target.value))}
                    className="w-full h-1.5 bg-forest-950 rounded-lg appearance-none cursor-pointer accent-forest-500"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs font-bold text-gray-300">
                    <span>Fans ON</span>
                    <span className="text-forest-400 font-mono">{buildingTelemetry.fans_on}</span>
                  </div>
                  <input 
                    type="range" min="0" max="10" step="1" 
                    value={buildingTelemetry.fans_on} 
                    onChange={(e) => handleBuildingSliderChange("fans_on", parseInt(e.target.value))}
                    className="w-full h-1.5 bg-forest-950 rounded-lg appearance-none cursor-pointer accent-forest-500"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs font-bold text-gray-300">
                    <span>ACs ON</span>
                    <span className="text-forest-400 font-mono">{buildingTelemetry.ac_on}</span>
                  </div>
                  <input 
                    type="range" min="0" max="5" step="1" 
                    value={buildingTelemetry.ac_on} 
                    onChange={(e) => handleBuildingSliderChange("ac_on", parseInt(e.target.value))}
                    className="w-full h-1.5 bg-forest-950 rounded-lg appearance-none cursor-pointer accent-forest-500"
                  />
                </div>
              </div>
            </div>

            {/* Leak alert simulation */}
            {buildingTelemetry.water_flow > 12.0 && (
              <div className="bg-red-950/60 border border-red-500/30 p-4 rounded-2xl flex items-start gap-3 text-red-300 text-xs leading-normal animate-pulse">
                <AlertTriangle className="w-5 h-5 flex-shrink-0" />
                <div>
                  <strong>Leakage Anomaly Detected:</strong> Water flow rate is abnormally high. Auto shut-off valve recommended. Notification dispatched to facility manager.
                </div>
              </div>
            )}

            {/* Predictions Card */}
            <div className="bg-forest-950/60 border border-forest-500/25 p-5 rounded-3xl grid grid-cols-3 gap-4 text-xs">
              <div>
                <span className="text-gray-400 block mb-0.5 font-bold uppercase tracking-wider">Electricity (Forecast)</span>
                <span className="font-bold text-white font-mono">{buildingPrediction.electricity} kWh</span>
              </div>
              <div>
                <span className="text-gray-400 block mb-0.5 font-bold uppercase tracking-wider">Water (Forecast)</span>
                <span className="font-bold text-white font-mono">{buildingPrediction.water} Liters</span>
              </div>
              <div>
                <span className="text-gray-400 block mb-0.5 font-bold uppercase tracking-wider">CO2 Footprint</span>
                <span className="font-bold text-emerald-400 font-mono">{buildingPrediction.carbon} kg</span>
              </div>
            </div>
          </div>
        </div>

      </main>
    </div>
  );
}
