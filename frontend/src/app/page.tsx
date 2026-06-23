"use client";

import Navbar from "@/components/Navbar";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Leaf, Eye, ShieldCheck, Database, Zap, Award, Sparkles } from "lucide-react";

export default function Home() {
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.15 }
    }
  };

  const itemVariants = {
    hidden: { y: 30, opacity: 0 },
    visible: { y: 0, opacity: 1, transition: { duration: 0.6, ease: "easeOut" } }
  };

  const statCards = [
    { title: "Carbon Saved", value: "14,820 kg", desc: "Equivalent to planting 680 trees", color: "text-forest-400" },
    { title: "Waste Sorted", value: "32.5 Tons", desc: "94% classification precision", color: "text-blue-400" },
    { title: "Active Dustbins", value: "1,240 Bins", desc: "IoT status monitored live", color: "text-yellow-400" },
    { title: "Spitting violations", value: "0 reported", desc: "Clean public pathways", color: "text-red-400" }
  ];

  const features = [
    {
      title: "Citizen Engagement Hub",
      description: "Upload snapshots of domestic waste to receive instant sorting guidelines, AI upcycling suggestions, and earn redeemable Green Credits.",
      link: "/citizen",
      icon: Award,
      btnText: "Open Citizen Hub",
      gradient: "from-emerald-500/20 to-teal-500/10"
    },
    {
      title: "Admin Review Desk",
      description: "Approve DIY recycling claims and review automated CV littering alerts. Securely manage public cleaning guidelines and cameras.",
      link: "/admin",
      icon: ShieldCheck,
      btnText: "Access Admin Console",
      gradient: "from-sky-500/20 to-indigo-500/10"
    },
    {
      title: "Government Heatmaps",
      description: "Visualize illegal trash hotspots, track smart bin status, and monitor carbon reduction trends across municipalities via GIS maps.",
      link: "/government",
      icon: Eye,
      btnText: "Launch Intelligence Map",
      gradient: "from-green-500/20 to-emerald-500/10"
    }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#07140e]">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-12 flex flex-col gap-20">
        
        {/* HERO SECTION */}
        <section className="relative grid lg:grid-cols-12 gap-12 items-center pt-8">
          
          <motion.div 
            className="lg:col-span-7 flex flex-col gap-6"
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8 }}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass-panel border-forest-500/35 w-fit">
              <Sparkles className="w-4 h-4 text-forest-400" />
              <span className="text-xs font-bold text-gray-200 uppercase tracking-widest font-outfit">SaaS Waste Segregation Engine</span>
            </div>

            <h1 className="text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-tight font-outfit">
              AI-Powered Waste <br/>
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-forest-400 via-emerald-300 to-green-400 glow-text-green">
                Segregation & Sustainability
              </span>
            </h1>

            <p className="text-gray-300 text-lg leading-relaxed max-w-xl">
              Transform environmental waste management using Computer Vision, IoT sensor telemetry, and gamified incentives. 
              Upload materials, check live cameras, control smart dustbins, and track carbon offsets in real-time.
            </p>

            <div className="flex flex-wrap gap-4 pt-4">
              <Link 
                href="/citizen" 
                className="group flex items-center gap-2 bg-gradient-to-r from-forest-500 to-emerald-600 hover:from-forest-400 hover:to-emerald-500 text-white font-semibold px-8 py-4 rounded-2xl transform active:scale-95 transition-all shadow-xl shadow-forest-900/50 hover:shadow-forest-500/25"
              >
                Get Started
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Link>
              
              <Link 
                href="/smart-bins" 
                className="flex items-center gap-2 glass-panel hover:bg-forest-950/40 border-forest-500/30 text-white font-semibold px-8 py-4 rounded-2xl transition-all"
              >
                <Database className="w-5 h-5 text-forest-400" />
                IoT Simulators
              </Link>
            </div>
          </motion.div>

          {/* Floating UI Hero Card */}
          <motion.div 
            className="lg:col-span-5 relative flex justify-center"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            <div className="w-full max-w-[400px] glass-panel p-6 rounded-[32px] border-forest-500/20 shadow-2xl relative overflow-hidden group">
              <div className="absolute top-[-10%] right-[-10%] w-[150px] h-[150px] bg-forest-500/10 rounded-full blur-[30px] group-hover:bg-forest-400/20 transition-all"></div>
              
              {/* Dynamic Classifier Mock Card */}
              <div className="flex flex-col gap-4">
                <div className="aspect-[4/3] bg-forest-950/80 border border-forest-500/30 rounded-2xl flex flex-col justify-center items-center gap-2 group-hover:border-forest-500/60 transition-colors">
                  <Leaf className="w-12 h-12 text-forest-500 animate-bounce" />
                  <span className="text-sm font-semibold text-gray-300">Awaiting Waste Detection...</span>
                </div>
                
                <div className="flex justify-between items-center text-sm border-b border-forest-500/20 pb-3">
                  <span className="text-gray-400">Target Type</span>
                  <span className="font-bold text-white">Smart Scan</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-gray-400">Carbon Value</span>
                  <span className="text-forest-400 font-bold font-outfit">+1.5 kg CO2</span>
                </div>
                
                <div className="bg-forest-950/40 border border-forest-500/20 p-4 rounded-2xl flex flex-col gap-1.5">
                  <span className="text-xs font-bold text-forest-400 uppercase tracking-widest">Next Upcycling Project</span>
                  <p className="text-xs text-gray-300 font-medium leading-relaxed">
                    Convert plastic drink containers into self-watering garden planters inside 10 minutes.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* METRICS GRID */}
        <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {statCards.map((stat, idx) => (
            <motion.div
              key={idx}
              className="glass-panel p-6 rounded-3xl border-forest-500/10 hover:border-forest-500/30 transition-all hover:-translate-y-1 duration-300 shadow-md"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.1 }}
            >
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{stat.title}</span>
              <p className={`text-3xl font-extrabold my-2 ${stat.color} font-outfit`}>{stat.value}</p>
              <span className="text-xs text-gray-300">{stat.desc}</span>
            </motion.div>
          ))}
        </section>

        {/* ROLES HUB DIRECTORY */}
        <section className="flex flex-col gap-8">
          <div className="text-center flex flex-col items-center gap-2 max-w-2xl mx-auto">
            <h2 className="text-3xl font-extrabold text-white font-outfit">Integrated Role Modules</h2>
            <p className="text-gray-300 text-sm">
              EcoWatch is a multi-dimensional platform serving diverse smart city stakeholders. Choose an operational portal below:
            </p>
          </div>

          <motion.div 
            className="grid md:grid-cols-3 gap-8"
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            {features.map((feature, idx) => {
              const Icon = feature.icon;
              return (
                <motion.div
                  key={idx}
                  variants={itemVariants}
                  className={`glass-panel bg-gradient-to-b ${feature.gradient} p-8 rounded-[32px] border-forest-500/10 flex flex-col justify-between items-start gap-6 hover:border-forest-500/30 transition-all hover:shadow-2xl`}
                >
                  <div className="flex flex-col gap-4">
                    <div className="p-4 bg-forest-950/80 rounded-2xl border border-forest-500/30 w-fit">
                      <Icon className="w-6 h-6 text-forest-400" />
                    </div>
                    <h3 className="text-xl font-bold text-white font-outfit">{feature.title}</h3>
                    <p className="text-gray-300 text-sm leading-relaxed">{feature.description}</p>
                  </div>

                  <Link 
                    href={feature.link}
                    className="flex items-center gap-2 text-forest-400 hover:text-forest-300 text-sm font-semibold transition-colors group mt-4"
                  >
                    {feature.btnText}
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </Link>
                </motion.div>
              );
            })}
          </motion.div>
        </section>

      </main>

      <footer className="glass-panel border-t border-forest-500/20 py-8 text-center text-xs text-gray-400 mt-20">
        <p>&copy; 2026 EcoWatch Smart City Network. Built with Next.js, PyTorch & YOLOv8.</p>
      </footer>
    </div>
  );
}
