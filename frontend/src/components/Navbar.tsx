"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Leaf, Award, User, ShieldAlert, BarChart3, Database } from "lucide-react";
import { useState, useEffect } from "react";

export default function Navbar() {
  const pathname = usePathname();
  const [userStats, setUserStats] = useState({ credits: 50, level: 1, xp: 0 });

  // Poll local storage to render live credits
  useEffect(() => {
    const fetchUser = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await fetch("/api/v1/auth/me", {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (res.ok) {
          const data = await res.json();
          setUserStats({
            credits: data.green_credits,
            level: data.level,
            xp: data.xp
          });
        }
      } catch (e) {
        // Fallback to local storage values if local API is not running
        const storedCredits = localStorage.getItem("green_credits");
        const storedLevel = localStorage.getItem("level");
        if (storedCredits) {
          setUserStats({
            credits: parseInt(storedCredits),
            level: parseInt(storedLevel || "1"),
            xp: 0
          });
        }
      }
    };
    fetchUser();
    const interval = setInterval(fetchUser, 3000);
    return () => clearInterval(interval);
  }, []);

  const navLinks = [
    { href: "/", label: "Home", icon: Leaf },
    { href: "/citizen", label: "Citizen Hub", icon: User },
    { href: "/admin", label: "Admin Control", icon: ShieldAlert },
    { href: "/government", label: "Gov Intelligence", icon: BarChart3 },
    { href: "/smart-bins", label: "IoT Simulators", icon: Database },
  ];

  return (
    <header className="sticky top-0 w-full z-50 glass-panel border-b border-forest-500/20 backdrop-blur-md px-6 py-4 flex justify-between items-center transition-all duration-300">
      <Link href="/" className="flex items-center gap-2 group">
        <div className="p-2 bg-gradient-to-br from-forest-400 to-forest-600 rounded-xl glow-green transform group-hover:scale-110 transition-all">
          <Leaf className="w-6 h-6 text-white" />
        </div>
        <span className="text-2xl font-bold tracking-tight text-white font-outfit">
          Eco<span className="text-forest-400">Watch</span>
        </span>
      </Link>

      <nav className="hidden md:flex items-center gap-1">
        {navLinks.map((link) => {
          const isActive = pathname === link.href;
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                isActive
                  ? "bg-forest-600/30 text-forest-300 border border-forest-500/30 shadow-inner"
                  : "text-gray-300 hover:text-white hover:bg-forest-900/40"
              }`}
            >
              <Icon className="w-4 h-4" />
              {link.label}
            </Link>
          );
        })}
      </nav>

      <div className="flex items-center gap-4">
        {/* Wallet Statistics Badge */}
        <div className="flex items-center gap-3 bg-forest-950/60 border border-forest-500/25 px-4 py-2 rounded-2xl">
          <div className="flex items-center gap-1.5 text-xs text-gray-300 font-semibold border-r border-forest-500/20 pr-3">
            <Award className="w-4 h-4 text-yellow-500" />
            <span>LVL {userStats.level}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-forest-300 font-bold">
            <Leaf className="w-4 h-4 text-forest-400" />
            <span>{userStats.credits} Credits</span>
          </div>
        </div>

        <Link
          href="/login"
          className="bg-forest-500 hover:bg-forest-400 text-white font-medium text-sm px-5 py-2.5 rounded-2xl transform active:scale-95 transition-all shadow-lg hover:shadow-forest-500/25"
        >
          Sign In
        </Link>
      </div>
    </header>
  );
}
