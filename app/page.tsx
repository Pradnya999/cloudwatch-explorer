"use client";

import { useEffect, useState } from "react";
import LogGroupsSidebar from "@/components/LogGroupsSidebar";
import StreamsList from "@/components/StreamsList";
import LogViewer from "@/components/LogViewer";

const REGIONS = [
  "us-east-1", "us-east-2", "us-west-1", "us-west-2",
  "eu-west-1", "eu-west-2", "eu-west-3", "eu-central-1", "eu-north-1",
  "ap-south-1", "ap-south-2",
  "ap-southeast-1", "ap-southeast-2", "ap-southeast-3",
  "ap-northeast-1", "ap-northeast-2", "ap-northeast-3",
  "ap-east-1", "me-south-1", "sa-east-1", "ca-central-1", "af-south-1",
];

export default function Home() {
  const [region, setRegion] = useState("us-east-1");
  const [profile, setProfile] = useState("default");
  const [profiles, setProfiles] = useState<string[]>(["default"]);
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [selectedStream, setSelectedStream] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/profiles")
      .then((r) => r.json())
      .then(setProfiles)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem("cwe-settings");
    if (saved) {
      const s = JSON.parse(saved);
      if (s.region) setRegion(s.region);
      if (s.profile) setProfile(s.profile);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("cwe-settings", JSON.stringify({ region, profile }));
  }, [region, profile]);

  const handleGroupToggle = (name: string) => {
    setSelectedGroups((prev) =>
      prev.includes(name) ? prev.filter((g) => g !== name) : [...prev, name]
    );
    setSelectedStream(null);
  };

  const selectClass =
    "bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-sky-500 transition-colors";

  return (
    <div className="flex flex-col h-screen bg-slate-950 text-slate-200 text-sm overflow-hidden">
      {/* Header */}
      <header className="flex items-center gap-3 px-4 h-11 bg-slate-900 border-b border-slate-700/50 flex-shrink-0">
        {/* Logo */}
        <div className="flex items-center gap-2 pr-3 border-r border-slate-700/50">
          <div className="w-5 h-5 rounded bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center flex-shrink-0 shadow-sm shadow-sky-900/50">
            <svg className="w-3 h-3 text-white" viewBox="0 0 16 10" fill="currentColor">
              <path d="M13 4.5A3 3 0 0010.5 2a3 3 0 00-5.6.5A2.5 2.5 0 003 5a2.5 2.5 0 002.5 2.5h7A2.5 2.5 0 0013 5v-.5z"/>
            </svg>
          </div>
          <span className="text-slate-100 font-semibold text-sm tracking-tight">CloudWatch Explorer</span>
        </div>

        <div className="flex items-center gap-1.5">
          <label className="text-xs text-slate-500 uppercase tracking-wide text-[10px]">Region</label>
          <select value={region} onChange={(e) => setRegion(e.target.value)} className={selectClass}>
            {REGIONS.map((r) => <option key={r}>{r}</option>)}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <label className="text-xs text-slate-500 uppercase tracking-wide text-[10px]">Profile</label>
          <select value={profile} onChange={(e) => setProfile(e.target.value)} className={selectClass}>
            {profiles.map((p) => <option key={p}>{p}</option>)}
          </select>
        </div>

        <span className="ml-auto text-xs text-slate-600">~/.aws/credentials</span>
      </header>

      {/* 3-panel layout */}
      <div className="flex flex-1 overflow-hidden">
        <aside className="w-64 border-r border-slate-700/50 flex-shrink-0 overflow-hidden flex flex-col">
          <LogGroupsSidebar
            region={region}
            profile={profile}
            selected={selectedGroups}
            onSelect={handleGroupToggle}
          />
        </aside>

        <aside className="w-56 border-r border-slate-700/50 flex-shrink-0 overflow-hidden flex flex-col">
          <StreamsList
            region={region}
            profile={profile}
            logGroups={selectedGroups}
            selected={selectedStream}
            onSelect={setSelectedStream}
          />
        </aside>

        <main className="flex-1 overflow-hidden flex flex-col">
          <LogViewer
            region={region}
            profile={profile}
            logGroups={selectedGroups}
            stream={selectedStream}
          />
        </main>
      </div>
    </div>
  );
}
