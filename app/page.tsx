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
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [selectedStream, setSelectedStream] = useState<string | null>(null);

  // Load available AWS profiles on mount
  useEffect(() => {
    fetch("/api/profiles")
      .then((r) => r.json())
      .then(setProfiles)
      .catch(() => {});
  }, []);

  // Persist region + profile to localStorage so they survive page refresh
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

  const handleGroupSelect = (name: string) => {
    setSelectedGroup(name);
    setSelectedStream(null); // clear stream when group changes
  };

  return (
    <div className="flex flex-col h-screen bg-gray-950 text-gray-200 text-sm overflow-hidden">
      {/* Top bar */}
      <header className="flex items-center gap-4 px-4 h-14 bg-gray-900 border-b border-gray-800 flex-shrink-0">
        <span className="text-blue-400 font-semibold tracking-tight">☁ CloudWatch Explorer</span>

        <div className="flex items-center gap-2 ml-4">
          <label className="text-xs text-gray-500">Region</label>
          <select
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-gray-200 focus:outline-none focus:border-blue-500"
          >
            {REGIONS.map((r) => <option key={r}>{r}</option>)}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs text-gray-500">Profile</label>
          <select
            value={profile}
            onChange={(e) => setProfile(e.target.value)}
            className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-gray-200 focus:outline-none focus:border-blue-500"
          >
            {profiles.map((p) => <option key={p}>{p}</option>)}
          </select>
        </div>

        <span className="ml-auto text-xs text-gray-600">~/.aws/credentials</span>
      </header>

      {/* 3-panel layout */}
      <div className="flex flex-1 overflow-hidden">
        {/* Panel 1: Log groups — fixed width */}
        <aside className="w-64 border-r border-gray-800 flex-shrink-0 overflow-hidden flex flex-col">
          <LogGroupsSidebar
            region={region}
            profile={profile}
            selected={selectedGroup}
            onSelect={handleGroupSelect}
          />
        </aside>

        {/* Panel 2: Log streams — fixed width */}
        <aside className="w-56 border-r border-gray-800 flex-shrink-0 overflow-hidden flex flex-col">
          <StreamsList
            region={region}
            profile={profile}
            logGroup={selectedGroup}
            selected={selectedStream}
            onSelect={setSelectedStream}
          />
        </aside>

        {/* Panel 3: Log viewer — takes remaining space */}
        <main className="flex-1 overflow-hidden flex flex-col">
          <LogViewer
            region={region}
            profile={profile}
            logGroup={selectedGroup}
            stream={selectedStream}
          />
        </main>
      </div>
    </div>
  );
}
