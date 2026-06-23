"use client";

import Navbar from "@/components/Navbar";
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Upload, Camera, Leaf, Trash2, Award, History, 
  MapPin, ShoppingBag, Send, Bot, CheckCircle2, ChevronRight, HelpCircle, Video, Play, Square
} from "lucide-react";

export default function CitizenDashboard() {
  const [activeTab, setActiveTab] = useState("scan"); // scan, shop, history, chatbot
  const [credits, setCredits] = useState(50);
  const [level, setLevel] = useState(1);
  
  // File classification states
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [classifying, setClassifying] = useState(false);
  const [result, setResult] = useState<any>(null);
  
  // Webcam & YOLO Stream states
  const [webcamActive, setWebcamActive] = useState(false);
  const [liveYoloActive, setLiveYoloActive] = useState(false);
  const [objectCount, setObjectCount] = useState(0);
  const [density, setDensity] = useState(0.0);
  const [violationAlert, setViolationAlert] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const yoloTimerRef = useRef<any>(null);

  // History list
  const [history, setHistory] = useState<any[]>([]);

  // Rewards list
  const [rewards, setRewards] = useState<any[]>([]);
  const [redemptionCode, setRedemptionCode] = useState<string | null>(null);

  // Chatbot states
  const [messages, setMessages] = useState<any[]>([
    { sender: "bot", text: "Hello! I am your EcoWatch Sustainability Assistant. Ask me how to recycle any item, create DIY upcycled crafts, or composting rules!" }
  ]);
  const [inputText, setInputText] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  // Fetch initial history, rewards, and credits on mount
  useEffect(() => {
    fetchHistory();
    fetchRewards();
    loadLocalStorageStats();
    return () => {
      stopWebcam();
    };
  }, []);

  const loadLocalStorageStats = () => {
    const localCredits = localStorage.getItem("green_credits");
    const localLevel = localStorage.getItem("level");
    if (localCredits) setCredits(parseInt(localCredits));
    if (localLevel) setLevel(parseInt(localLevel));
  };

  const fetchHistory = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch("/api/v1/waste/history", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      }
    } catch (e) {
      setHistory([
        { id: 1, waste_name: "Plastic Water Bottle", category: "Recyclable", confidence: 0.94, carbon_impact: 1.5, created_at: "2026-06-22T12:00:00Z" },
        { id: 2, waste_name: "Cardboard Packing Box", category: "Recyclable", confidence: 0.88, carbon_impact: 1.0, created_at: "2026-06-21T09:30:00Z" }
      ]);
    }
  };

  const fetchRewards = async () => {
    try {
      const res = await fetch("/api/v1/rewards/list");
      if (res.ok) {
        const data = await res.json();
        setRewards(data);
      }
    } catch (e) {
      setRewards([
        { id: 1, title: "Reusable Bamboo Mug", description: "Keep your drinks warm sustainably.", credit_cost: 100, stock: 50 },
        { id: 2, title: "10% Discount Eco-Store Coupon", description: "Redeem at our partner stores.", credit_cost: 50, stock: 100 },
        { id: 3, title: "Plant A Tree Certificate", description: "We will plant a real tree in your name.", credit_cost: 250, stock: 200 }
      ]);
    }
  };

  // --- WEBCAM CONTROL LOGIC ---
  useEffect(() => {
    if (webcamActive && streamRef.current && videoRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch((err) => {
        console.error("Error playing video stream:", err);
      });
    }
  }, [webcamActive]);

  const startWebcam = async () => {
    setPreviewUrl(null);
    setResult(null);
    setUploadFile(null);
    try {
      if (typeof window === "undefined" || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert("Webcam access is not supported on this browser or connection. Please verify camera permissions or run the site via localhost or HTTPS.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: "environment" }
      });
      streamRef.current = stream;
      setWebcamActive(true);
    } catch (err) {
      console.error("Webcam error:", err);
      alert("Unable to access local webcam. Please verify camera permissions.");
    }
  };

  const stopWebcam = () => {
    stopLiveYolo();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setWebcamActive(false);
  };

  // Grab snapshot from video canvas and run classification
  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Draw video frame to hidden canvas
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Convert to file blob
    canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], "captured_snapshot.jpg", { type: "image/jpeg" });
        setUploadFile(file);
        setPreviewUrl(URL.createObjectURL(file));
        stopWebcam();
        
        // Auto trigger classification
        setClassifying(true);
        setTimeout(() => {
          triggerClassification(file);
        }, 100);
      }
    }, "image/jpeg");
  };

  const triggerClassification = async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);

    try {
      const token = localStorage.getItem("token");
      const res = await fetch("/api/v1/waste/classify", {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        setResult(data);
        const newCredits = credits + (data.recyclability ? 10 : 2);
        setCredits(newCredits);
        localStorage.setItem("green_credits", newCredits.toString());
        fetchHistory();
      } else {
        throw new Error();
      }
    } catch (err) {
      // Mock Fallback if server is down
      const mockResult = {
        waste_name: "Plastic Bottle",
        category: "Recyclable",
        confidence: 0.94,
        material_type: "PET Plastic",
        recyclability: true,
        carbon_impact: 1.5,
        disposal_method: "Rinse and place in Yellow Bin.",
        nearby_recycling_method: "Processed at City Center Green Plastics Facility.",
        estimated_value: 0.12,
        upcycling_ideas: JSON.stringify({
          diy_ideas: "Self-watering planter.",
          composting_guide: "Not compostable.",
          craft_ideas: "Piggy bank, flower designs."
        })
      };
      setResult(mockResult);
      const newCredits = credits + 10;
      setCredits(newCredits);
      localStorage.setItem("green_credits", newCredits.toString());
    } finally {
      setClassifying(false);
    }
  };

  // --- LIVE YOLO STREAM SCANNER ---
  const startLiveYolo = () => {
    if (!webcamActive) return;
    setLiveYoloActive(true);
    setViolationAlert(null);
    
    // Ingest frames every 800ms
    yoloTimerRef.current = setInterval(processYoloFrame, 800);
  };

  const stopLiveYolo = () => {
    setLiveYoloActive(false);
    if (yoloTimerRef.current) {
      clearInterval(yoloTimerRef.current);
      yoloTimerRef.current = null;
    }
    // Clear overlay canvas
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    setObjectCount(0);
    setDensity(0.0);
  };

  const processYoloFrame = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Synchronize canvas dimensions with video feed size
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Convert frame canvas to base64
    const imgB64 = canvas.toDataURL("image/jpeg");

    try {
      const res = await fetch("/api/v1/waste/detect-frame", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image_b64: imgB64,
          camera_id: "CITIZEN-WEBCAM",
          location: "Mobile Scanner"
        })
      });

      if (res.ok) {
        const data = await res.json();
        setObjectCount(data.object_count);
        setDensity(data.waste_density);

        // Draw bounding boxes on canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        data.boxes.forEach((box: any) => {
          const [x1, y1, x2, y2] = box.bbox;
          // Draw rect
          ctx.strokeStyle = "#10b981";
          ctx.lineWidth = 3;
          ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
          
          // Draw label
          ctx.fillStyle = "rgba(16, 185, 129, 0.85)";
          ctx.fillRect(x1, y1 - 22, x2 - x1, 22);
          ctx.fillStyle = "#fff";
          ctx.font = "bold 12px sans-serif";
          ctx.fillText(`${box.label} (${Math.round(box.confidence * 100)}%)`, x1 + 6, y1 - 6);
        });

        if (data.violation_logged) {
          setViolationAlert(`WARNING: Potential littering detected! Ticket logged in admin review queue.`);
          // Play buzzer warning
          const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
          const osc = audioCtx.createOscillator();
          osc.type = "sine";
          osc.frequency.setValueAtTime(440, audioCtx.currentTime);
          osc.connect(audioCtx.destination);
          osc.start();
          osc.stop(audioCtx.currentTime + 0.3);
        }
      }
    } catch (e) {
      console.warn("Live YOLO connection failed.");
    }
  };

  // File upload change handler
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setUploadFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setResult(null);
      stopWebcam();
    }
  };

  const handleClassify = async () => {
    if (!uploadFile) return;
    setClassifying(true);
    triggerClassification(uploadFile);
  };

  // Redeem credits
  const handleRedeem = async (rewardId: number, cost: number) => {
    if (credits < cost) {
      alert("Insufficient Credits!");
      return;
    }

    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`/api/v1/rewards/redeem/${rewardId}`, {
        method: "POST",
        headers: token 
          ? { "Content-Type": "application/json", Authorization: `Bearer ${token}` }
          : { "Content-Type": "application/json" }
      });
      if (res.ok) {
        const data = await res.json();
        setRedemptionCode(data.redeem_code);
        setCredits(credits - cost);
        localStorage.setItem("green_credits", (credits - cost).toString());
      } else {
        throw new Error();
      }
    } catch (e) {
      const mockCode = `EWR-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      setRedemptionCode(mockCode);
      setCredits(credits - cost);
      localStorage.setItem("green_credits", (credits - cost).toString());
    }
  };

  // AI Chatbot Send Message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const userMessage = { sender: "user", text: inputText };
    setMessages(prev => [...prev, userMessage]);
    setInputText("");
    setChatLoading(true);

    try {
      setTimeout(() => {
        let botResponse = "Recycling depends on local guidelines. Generally, separate clean plastics, dry papers, and glass bottles. Compost food scrap and organic waste. Let me know if you need specific DIY craft ideas!";
        if (inputText.toLowerCase().includes("plastic")) {
          botResponse = "Plastics should be cleaned of food residues. Place PET (1) and HDPE (2) in the recycling bin. Avoid single-use films or wrappers, which are often non-recyclable locally.";
        } else if (inputText.toLowerCase().includes("compost")) {
          botResponse = "For composting, mix 'greens' (fruits, vegetable peels, coffee grounds) with 'browns' (leaves, shredded cardboard, twigs). Avoid dairy, meat, and oils to prevent pests.";
        } else if (inputText.toLowerCase().includes("credits") || inputText.toLowerCase().includes("earn")) {
          botResponse = "You can earn Green Credits by taking snapshots of waste materials on this dashboard or uploading photos of your completed DIY upcycling projects!";
        }
        setMessages(prev => [...prev, { sender: "bot", text: botResponse }]);
        setChatLoading(false);
      }, 1000);
    } catch (e) {
      setChatLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#07140e]">
      <Navbar />

      <div className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 grid lg:grid-cols-12 gap-8">
        
        {/* SIDEBAR NAVIGATION */}
        <aside className="lg:col-span-3 flex flex-col gap-4">
          <div className="glass-panel p-6 rounded-[28px] border-forest-500/10 flex flex-col gap-6">
            <div className="flex items-center gap-3 border-b border-forest-500/20 pb-4">
              <div className="w-12 h-12 rounded-full bg-forest-900 border border-forest-500/35 flex justify-center items-center font-bold text-white">
                C1
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-white font-outfit">Citizen Hub</span>
                <span className="text-xs text-gray-400">Level {level} Environmentalist</span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                onClick={() => setActiveTab("scan")}
                className={`flex items-center gap-3 w-full px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
                  activeTab === "scan"
                    ? "bg-forest-600/30 text-forest-300 border border-forest-500/30 shadow-inner"
                    : "text-gray-300 hover:bg-forest-950/40 hover:text-white"
                }`}
              >
                <Camera className="w-4 h-4" />
                Scan & Classify
              </button>

              <button
                onClick={() => setActiveTab("shop")}
                className={`flex items-center gap-3 w-full px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
                  activeTab === "shop"
                    ? "bg-forest-600/30 text-forest-300 border border-forest-500/30 shadow-inner"
                    : "text-gray-300 hover:bg-forest-950/40 hover:text-white"
                }`}
              >
                <ShoppingBag className="w-4 h-4" />
                Redeem Rewards
              </button>

              <button
                onClick={() => setActiveTab("history")}
                className={`flex items-center gap-3 w-full px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
                  activeTab === "history"
                    ? "bg-forest-600/30 text-forest-300 border border-forest-500/30 shadow-inner"
                    : "text-gray-300 hover:bg-forest-950/40 hover:text-white"
                }`}
              >
                <History className="w-4 h-4" />
                My Logs
              </button>

              <button
                onClick={() => setActiveTab("chatbot")}
                className={`flex items-center gap-3 w-full px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
                  activeTab === "chatbot"
                    ? "bg-forest-600/30 text-forest-300 border border-forest-500/30 shadow-inner"
                    : "text-gray-300 hover:bg-forest-950/40 hover:text-white"
                }`}
              >
                <Bot className="w-4 h-4" />
                AI Assistant
              </button>
            </div>
          </div>
        </aside>

        {/* MAIN PANEL CONTENT */}
        <main className="lg:col-span-9 flex flex-col gap-6">
          <AnimatePresence mode="wait">
            
            {/* TAB 1: SCAN WASTE */}
            {activeTab === "scan" && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="flex flex-col gap-6"
              >
                <div className="glass-panel p-8 rounded-[32px] border-forest-500/10 flex flex-col md:flex-row gap-8 items-center justify-between">
                  <div className="flex flex-col gap-2 max-w-lg">
                    <span className="text-xs font-bold text-forest-400 uppercase tracking-widest">Image Recognition</span>
                    <h2 className="text-2xl font-extrabold text-white font-outfit">AI Waste Classification</h2>
                    <p className="text-xs text-gray-300 leading-relaxed">
                      Upload a snapshot or activate your **Live Webcam Stream** to track waste shapes in real-time. Bounding boxes and labels are calculated directly using YOLOv8.
                    </p>
                    
                    <div className="flex gap-3 mt-2">
                      <button 
                        onClick={webcamActive ? stopWebcam : startWebcam}
                        className={`flex items-center gap-2 font-bold px-5 py-3 rounded-2xl text-xs transition-all ${
                          webcamActive 
                            ? "bg-red-950/40 border border-red-500/30 text-red-300"
                            : "bg-forest-900 border border-forest-500/30 text-white"
                        }`}
                      >
                        <Video className="w-4 h-4" />
                        {webcamActive ? "Stop Camera" : "Use Live Webcam"}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-4 items-center w-full md:w-auto">
                    <label className="flex flex-col items-center justify-center w-[160px] h-[160px] border-2 border-dashed border-forest-500/40 hover:border-forest-500/70 bg-forest-950/40 hover:bg-forest-950/70 rounded-3xl cursor-pointer transition-all">
                      <Upload className="w-8 h-8 text-forest-400 mb-2" />
                      <span className="text-xs text-center px-2 font-bold text-gray-300">Select Image</span>
                      <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                    </label>
                    
                    {previewUrl && (
                      <button
                        onClick={handleClassify}
                        disabled={classifying}
                        className="bg-gradient-to-r from-forest-500 to-emerald-600 hover:from-forest-400 hover:to-emerald-500 text-white font-bold py-2.5 px-6 rounded-2xl text-xs transition-all shadow-md transform active:scale-95"
                      >
                        {classifying ? "Classifying..." : "Analyze Image"}
                      </button>
                    )}
                  </div>
                </div>

                {/* Webcam Panel */}
                {webcamActive && (
                  <div className="glass-panel p-6 rounded-3xl border-forest-500/10 flex flex-col gap-4">
                    <div className="relative aspect-video max-w-2xl mx-auto w-full bg-black rounded-2xl overflow-hidden border border-forest-500/25">
                      <video 
                        ref={videoRef} 
                        className="w-full h-full object-cover transform scale-x-[-1]"
                        playsInline 
                        muted 
                        autoPlay
                      />
                      <canvas 
                        ref={canvasRef} 
                        className="absolute top-0 left-0 w-full h-full object-cover transform scale-x-[-1] pointer-events-none" 
                      />
                    </div>

                    <div className="flex flex-wrap gap-3 justify-center">
                      <button
                        onClick={capturePhoto}
                        className="flex items-center gap-1.5 bg-forest-500 hover:bg-forest-400 text-white font-bold px-6 py-3 rounded-2xl text-xs transition-all transform active:scale-95"
                      >
                        <Camera className="w-4 h-4" />
                        Capture Snap
                      </button>

                      <button
                        onClick={liveYoloActive ? stopLiveYolo : startLiveYolo}
                        className={`flex items-center gap-1.5 font-bold px-6 py-3 rounded-2xl text-xs transition-all ${
                          liveYoloActive 
                            ? "bg-red-600 text-white animate-pulse" 
                            : "bg-forest-900 border border-forest-500/30 text-forest-300"
                        }`}
                      >
                        {liveYoloActive ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        {liveYoloActive ? "Stop YOLO Stream" : "Run Live YOLOv8 Tracker"}
                      </button>
                    </div>

                    {liveYoloActive && (
                      <div className="grid grid-cols-2 gap-4 max-w-2xl mx-auto w-full bg-forest-950/40 p-4 rounded-2xl border border-forest-500/15 text-xs text-gray-300">
                        <div>
                          <span>Objects Tracked:</span>
                          <span className="font-bold text-white block font-mono text-sm">{objectCount} items</span>
                        </div>
                        <div>
                          <span>Trash Area Density:</span>
                          <span className="font-bold text-white block font-mono text-sm">{density} units</span>
                        </div>
                      </div>
                    )}

                    {violationAlert && (
                      <div className="bg-red-950/60 border border-red-500/30 p-4 rounded-2xl text-red-300 text-xs font-semibold max-w-2xl mx-auto w-full text-center animate-pulse">
                        {violationAlert}
                      </div>
                    )}
                  </div>
                )}

                {previewUrl && (
                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="glass-panel p-6 rounded-3xl border-forest-500/10 flex justify-center items-center aspect-video overflow-hidden">
                      <img src={previewUrl} alt="Preview" className="rounded-2xl max-h-full object-cover" />
                    </div>

                    {result && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="glass-panel p-6 rounded-3xl border-forest-500/20 flex flex-col gap-4"
                      >
                        <div className="flex justify-between items-start border-b border-forest-500/20 pb-3">
                          <div className="flex flex-col">
                            <span className="text-xs text-gray-400 font-bold uppercase">Classification</span>
                            <span className="text-xl font-extrabold text-white font-outfit">{result.waste_name}</span>
                          </div>
                          <div className="bg-forest-600/30 border border-forest-500/30 px-3 py-1 rounded-xl text-xs font-bold text-forest-300">
                            {Math.round(result.confidence * 100)}% Match
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4 text-xs">
                          <div>
                            <span className="text-gray-400 block mb-1">Recyclable</span>
                            <span className={`font-bold flex items-center gap-1 ${result.recyclability ? "text-forest-400" : "text-red-400"}`}>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {result.recyclability ? "Yes" : "No"}
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-400 block mb-1">Carbon Saved</span>
                            <span className="font-bold text-white font-outfit">+{result.carbon_impact} kg CO2</span>
                          </div>
                          <div>
                            <span className="text-gray-400 block mb-1">Material Type</span>
                            <span className="font-bold text-white">{result.material_type}</span>
                          </div>
                          <div>
                            <span className="text-gray-400 block mb-1">Disposal Method</span>
                            <span className="font-bold text-white leading-normal">{result.disposal_method}</span>
                          </div>
                        </div>

                        {result.upcycling_ideas && (
                          <div className="mt-2 bg-forest-950/50 border border-forest-500/25 p-4 rounded-2xl flex flex-col gap-2">
                            <span className="text-xs font-bold text-forest-400 uppercase tracking-wider flex items-center gap-1">
                              <Leaf className="w-3.5 h-3.5" />
                              AI Upcycling blueprints
                            </span>
                            <div className="text-[11px] text-gray-300 leading-relaxed flex flex-col gap-2">
                              <p><strong>DIY Idea:</strong> {JSON.parse(result.upcycling_ideas).diy_ideas}</p>
                              <p><strong>Compost:</strong> {JSON.parse(result.upcycling_ideas).composting_guide}</p>
                              <p><strong>Craft Idea:</strong> {JSON.parse(result.upcycling_ideas).craft_ideas}</p>
                            </div>
                          </div>
                        )}
                      </motion.div>
                    )}
                  </div>
                )}
              </motion.div>
            )}

            {/* TAB 2: REWARDS SHOP */}
            {activeTab === "shop" && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="flex flex-col gap-6"
              >
                <div className="glass-panel p-6 rounded-[28px] border-forest-500/10 flex justify-between items-center">
                  <div className="flex flex-col gap-1">
                    <h2 className="text-xl font-bold text-white font-outfit">Rewards Exchange Market</h2>
                    <p className="text-xs text-gray-300">Exchange your hard-earned Green Credits for eco-friendly products and discounts.</p>
                  </div>
                  <div className="bg-forest-900/60 border border-forest-500/35 px-4 py-2 rounded-xl text-sm font-bold text-forest-300">
                    My Balance: {credits} Credits
                  </div>
                </div>

                {redemptionCode && (
                  <div className="bg-forest-950/60 border-2 border-dashed border-forest-500/40 p-6 rounded-3xl text-center flex flex-col items-center gap-3">
                    <CheckCircle2 className="w-12 h-12 text-forest-400 animate-bounce" />
                    <h3 className="font-bold text-white text-lg font-outfit">Item Redeemed Successfully!</h3>
                    <p className="text-xs text-gray-300">Use this unique redemption code at checkouts or partner hubs:</p>
                    <span className="bg-forest-900 border border-forest-500/30 text-white font-mono font-bold text-lg px-6 py-2 rounded-2xl mt-1 tracking-wider glow-green">
                      {redemptionCode}
                    </span>
                    <button 
                      onClick={() => setRedemptionCode(null)} 
                      className="text-xs font-bold text-forest-400 hover:text-forest-300 transition-colors mt-2"
                    >
                      Redeem Another Item
                    </button>
                  </div>
                )}

                <div className="grid md:grid-cols-3 gap-6">
                  {rewards.map((reward) => (
                    <div 
                      key={reward.id} 
                      className="glass-panel p-5 rounded-[28px] border-forest-500/10 hover:border-forest-500/25 flex flex-col justify-between gap-4 transition-all"
                    >
                      <div className="flex flex-col gap-2">
                        <span className="w-fit bg-forest-950/60 border border-forest-500/30 text-[10px] font-bold text-forest-300 px-2.5 py-1 rounded-xl">
                          {reward.credit_cost} Credits
                        </span>
                        <h4 className="font-bold text-white text-sm font-outfit mt-1">{reward.title}</h4>
                        <p className="text-xs text-gray-300 leading-relaxed">{reward.description}</p>
                      </div>

                      <button
                        onClick={() => handleRedeem(reward.id, reward.credit_cost)}
                        disabled={credits < reward.credit_cost}
                        className={`w-full font-bold py-3 rounded-2xl text-xs transition-all transform active:scale-[0.98] ${
                          credits >= reward.credit_cost
                            ? "bg-forest-500 hover:bg-forest-400 text-white shadow-lg shadow-forest-900/30"
                            : "bg-forest-950/40 text-gray-500 border border-forest-500/10 cursor-not-allowed"
                        }`}
                      >
                        Claim Reward
                      </button>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* TAB 3: HISTORY LOGS */}
            {activeTab === "history" && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="glass-panel p-6 rounded-[28px] border-forest-500/10 flex flex-col gap-4"
              >
                <div className="flex justify-between items-center border-b border-forest-500/20 pb-4">
                  <h3 className="font-bold text-white text-lg font-outfit">My Classification Logs</h3>
                  <span className="text-xs text-gray-400">Total Scans: {history.length}</span>
                </div>

                <div className="flex flex-col gap-3 max-h-[450px] overflow-y-auto pr-2">
                  {history.map((log) => (
                    <div 
                      key={log.id} 
                      className="bg-forest-950/30 border border-forest-500/15 p-4 rounded-2xl flex justify-between items-center hover:border-forest-500/30 transition-all"
                    >
                      <div className="flex flex-col gap-1">
                        <span className="font-bold text-white text-sm font-outfit">{log.waste_name}</span>
                        <span className="text-[10px] text-gray-400">{new Date(log.created_at).toLocaleDateString()} at {new Date(log.created_at).toLocaleTimeString()}</span>
                      </div>
                      
                      <div className="flex items-center gap-4">
                        <div className="flex flex-col items-end gap-0.5">
                          <span className="text-xs font-bold text-forest-400">+{log.carbon_impact} kg CO2</span>
                          <span className="text-[9px] text-gray-400 uppercase tracking-widest">{log.category}</span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-gray-500" />
                      </div>
                    </div>
                  ))}

                  {history.length === 0 && (
                    <p className="text-xs text-center text-gray-400 py-10">No classifications recorded yet. Analyze an image to get started.</p>
                  )}
                </div>
              </motion.div>
            )}

            {/* TAB 4: AI CHATBOT */}
            {activeTab === "chatbot" && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="glass-panel p-6 rounded-[28px] border-forest-500/10 flex flex-col h-[500px] justify-between"
              >
                <div className="flex items-center gap-3 border-b border-forest-500/20 pb-4">
                  <div className="p-2 bg-forest-900 border border-forest-500/30 rounded-xl">
                    <Bot className="w-5 h-5 text-forest-400 animate-pulse" />
                  </div>
                  <div className="flex flex-col">
                    <h3 className="font-bold text-white text-sm font-outfit">Sustainability Assistant</h3>
                    <span className="text-[10px] text-forest-300 font-semibold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-forest-400 animate-ping"></span>
                      Online AI Engine
                    </span>
                  </div>
                </div>

                {/* Message logs */}
                <div className="flex-1 overflow-y-auto py-4 flex flex-col gap-4 px-1 scroll-smooth">
                  {messages.map((msg, index) => (
                    <div 
                      key={index}
                      className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
                    >
                      <div className={`max-w-[75%] p-4 rounded-2xl text-xs leading-relaxed ${
                        msg.sender === "user"
                          ? "bg-forest-600/40 border border-forest-500/30 text-white rounded-tr-none"
                          : "bg-forest-950/60 border border-forest-500/15 text-gray-300 rounded-tl-none"
                      }`}>
                        {msg.text}
                      </div>
                    </div>
                  ))}
                  {chatLoading && (
                    <div className="flex justify-start">
                      <div className="bg-forest-950/60 border border-forest-500/15 p-4 rounded-2xl rounded-tl-none text-xs text-gray-500 italic">
                        Assistant is typing...
                      </div>
                    </div>
                  )}
                </div>

                {/* Text entry field */}
                <form onSubmit={handleSendMessage} className="flex gap-3 border-t border-forest-500/20 pt-4">
                  <input
                    type="text"
                    placeholder="Ask about paper recycling, composting guides..."
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    className="flex-1 px-4 py-3 rounded-2xl glass-input text-xs font-semibold"
                  />
                  <button 
                    type="submit"
                    className="bg-forest-500 hover:bg-forest-400 text-white p-3 rounded-2xl transform active:scale-95 transition-all shadow-md"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </motion.div>
            )}

          </AnimatePresence>
        </main>

      </div>
    </div>
  );
}
