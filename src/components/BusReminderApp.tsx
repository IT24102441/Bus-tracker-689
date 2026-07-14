"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Clock,
  ArrowUpDown,
  Footprints,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  MapPin,
  Info,
  Calendar,
  AlertCircle,
  HelpCircle,
  Play
} from "lucide-react";
import { useBusReminder, formatTo12Hour, BUS_SCHEDULE } from "@/hooks/useBusReminder";
import { getPredictedOffsets, logBusArrival } from "@/actions/busActions";

export default function BusReminderApp() {
  const [mounted, setMounted] = useState(false);
  const [direction, setDirection] = useState<"to_nugegoda" | "to_pittugala">("to_nugegoda");
  const [walkingTimes, setWalkingTimes] = useState<Record<"to_nugegoda" | "to_pittugala", number>>({
    to_nugegoda: 10,
    to_pittugala: 5,
  });
  const walkingTime = walkingTimes[direction];
  const [isScheduleOpen, setIsScheduleOpen] = useState(true);

  // Simulation states
  const [simulationEnabled, setSimulationEnabled] = useState(false);
  const [simHours, setSimHours] = useState("08");
  const [simMinutes, setSimMinutes] = useState("00");

  // MongoDB & custom schedule states
  const [schedule, setSchedule] = useState<Record<"to_nugegoda" | "to_pittugala", string[]>>(BUS_SCHEDULE);
  const [isDbConnected, setIsDbConnected] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [newTime, setNewTime] = useState("");
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [predictedOffsets, setPredictedOffsets] = useState<Record<string, number>>({});
  const [isLoggingArrival, setIsLoggingArrival] = useState(false);
  const [selectedBusTime, setSelectedBusTime] = useState<string | null>(null);

  // Reset manual selection when switching directions
  useEffect(() => {
    setSelectedBusTime(null);
  }, [direction]);

  useEffect(() => {
    setMounted(true);
    
    // Fetch schedule from API (MongoDB fallback included)
    fetch("/api/schedule")
      .then((res) => res.json())
      .then((resData) => {
        if (resData.data) {
          setSchedule(resData.data);
        }
        if (resData.source === "mongodb") {
          setIsDbConnected(true);
        }
      })
      .catch((err) => console.error("Error fetching schedule:", err));

    // Fetch Machine Learning Predictions
    getPredictedOffsets()
      .then(setPredictedOffsets)
      .catch((err) => console.error("Error fetching ML predictions:", err));
  }, []);

  const saveScheduleToDb = useCallback(async (dir: "to_nugegoda" | "to_pittugala", times: string[]) => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ direction: dir, times }),
      });
      const data = await res.json();
      if (!res.ok) {
        console.error("Failed to save schedule:", data.error);
        alert(`Failed to save: ${data.error}`);
      }
    } catch (err) {
      console.error("Error saving schedule:", err);
      alert("Error connecting to database endpoint.");
    } finally {
      setIsSaving(false);
    }
  }, []);

  const handleAddTime = useCallback(async (time: string) => {
    if (!time) return;
    const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    if (!timeRegex.test(time)) {
      alert("Invalid time format. Please use HH:MM");
      return;
    }
    const currentTimes = schedule[direction];
    if (currentTimes.includes(time)) {
      alert("This departure time already exists.");
      return;
    }
    const updatedTimes = [...currentTimes, time].sort();
    const updatedSchedule = { ...schedule, [direction]: updatedTimes };
    setSchedule(updatedSchedule);
    setNewTime("");

    if (isDbConnected) {
      await saveScheduleToDb(direction, updatedTimes);
    } else {
      alert("Schedule updated locally. Connect MongoDB Atlas (set MONGODB_URI) to persist changes.");
    }
  }, [direction, schedule, isDbConnected, saveScheduleToDb]);

  const handleRemoveTime = useCallback(async (timeToRemove: string) => {
    const updatedTimes = schedule[direction].filter(t => t !== timeToRemove);
    const updatedSchedule = { ...schedule, [direction]: updatedTimes };
    setSchedule(updatedSchedule);

    if (isDbConnected) {
      await saveScheduleToDb(direction, updatedTimes);
    } else {
      alert("Schedule updated locally. Connect MongoDB Atlas (set MONGODB_URI) to persist changes.");
    }
  }, [direction, schedule, isDbConnected, saveScheduleToDb]);

  const {
    currentTime,
    nextBus,
    scheduleItems,
    leaveTime,
    timeToBusSeconds,
    timeToLeaveSeconds,
    isUrgent,
    isMissed,
    isBusDeparted,
    estimatedArrivalTime,
    timeBlock,
    offset,
    actualNextBusTimeStr,
  } = useBusReminder({
    direction,
    walkingTime,
    simulationEnabled,
    simulationTimeStr: `${simHours}:${simMinutes}`,
    customSchedule: schedule,
    predictedOffsets,
    selectedBusTime,
  });

  useEffect(() => {
    if (!selectedBusTime && actualNextBusTimeStr) {
      setSelectedBusTime(actualNextBusTimeStr);
    }
  }, [actualNextBusTimeStr, selectedBusTime]);

  const handleBusArrived = useCallback(async () => {
    if (!nextBus) return;
    setIsLoggingArrival(true);
    try {
      const res = await logBusArrival(nextBus.timeStr);
      if (res.success) {
        alert("Bus arrival logged successfully! ML predictions have been updated.");
        const newOffsets = await getPredictedOffsets();
        setPredictedOffsets(newOffsets);
      } else {
        alert(`Failed to log: ${res.error}`);
      }
    } catch (err) {
      console.error(err);
      alert("Error logging arrival.");
    } finally {
      setIsLoggingArrival(false);
    }
  }, [nextBus]);

  if (!mounted) {
    return (
      <div className="flex flex-col flex-1 items-center justify-center bg-zinc-950 text-zinc-400 min-h-screen">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full border-4 border-emerald-500/20 border-t-emerald-500 animate-spin" />
          <div className="text-sm font-medium tracking-wide">Loading Route 689 Tracker...</div>
        </div>
      </div>
    );
  }

  // Format time display
  const formatTimeWithSeconds = (date: Date) => {
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  };

  const formatDateStr = (date: Date) => {
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
    });
  };

  // Convert seconds to human readable countdown
  const formatCountdown = (totalSeconds: number) => {
    const absSeconds = Math.abs(totalSeconds);
    const hours = Math.floor(absSeconds / 3600);
    const minutes = Math.floor((absSeconds % 3600) / 60);
    const seconds = absSeconds % 60;

    let parts = [];
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0 || hours > 0) parts.push(`${minutes}m`);
    parts.push(`${seconds}s`);

    const suffix = totalSeconds < 0 ? " ago" : "";
    return parts.join(" ") + suffix;
  };

  // Preset options for walking time
  const walkingPresets = [5, 10, 15, 20];

  // Quick simulation helper
  const setQuickSim = (hours: string, minutes: string) => {
    setSimHours(hours);
    setSimMinutes(minutes);
    setSimulationEnabled(true);
  };

  return (
    <div className="min-h-screen bg-zinc-900 sm:bg-gradient-to-tr sm:from-zinc-950 sm:via-zinc-900 sm:to-emerald-950/20 flex flex-col items-center justify-center p-0 sm:p-6 font-sans antialiased text-zinc-100 select-none">
      
      {/* Background decoration for desktop view */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-emerald-500/5 rounded-full blur-3xl pointer-events-none hidden sm:block" />
      <div className="absolute bottom-1/4 left-1/2 -translate-x-1/2 translate-y-1/2 w-[400px] h-[400px] bg-amber-500/5 rounded-full blur-3xl pointer-events-none hidden sm:block" />

      {/* Main phone mockup wrapper */}
      <div className="w-full max-w-md min-h-screen sm:min-h-[850px] sm:max-h-[900px] sm:rounded-[48px] sm:border-[12px] sm:border-zinc-800/90 sm:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] overflow-hidden relative flex flex-col bg-zinc-950 text-white scrollbar-none z-10">
        
        {/* iOS Notch / Dynamic Island simulation */}
        <div className="sticky top-0 z-30 bg-zinc-950/90 backdrop-blur-md pt-3 pb-2 px-6 flex justify-between items-center border-b border-zinc-900/50">
          <span className="text-xs font-semibold tracking-tight text-zinc-400">Route 689 Tracker</span>
          <div className="w-24 h-5 bg-black rounded-full absolute left-1/2 -translate-x-1/2 flex items-center justify-center border border-zinc-800/40 hidden sm:flex">
            <div className="w-2 h-2 rounded-full bg-zinc-900 absolute right-4" />
          </div>
          <div className="flex items-center gap-1.5 text-zinc-400">
            {simulationEnabled && (
              <span className="text-[10px] bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider animate-pulse">
                Simulated
              </span>
            )}
            <Clock className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* Inner Content Area */}
        <div className="flex-1 px-4 py-4 flex flex-col gap-5 overflow-y-auto pb-8">
          
          {/* Real-time Clock display */}
          <div className="flex flex-col items-center justify-center py-4 text-center">
            <span className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
              {formatDateStr(currentTime)}
            </span>
            <h1 className="text-4xl font-extrabold tracking-tighter bg-gradient-to-b from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent mt-1 tabular-nums drop-shadow-md">
              {formatTimeWithSeconds(currentTime)}
            </h1>
            <p className="text-xs text-zinc-500 mt-1.5 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-zinc-400" />
              Route 689 • Pittugala ⇋ Nugegoda
            </p>
            {/* MongoDB Connection Status Badge */}
            <div className="mt-3">
              {isDbConnected ? (
                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20 font-semibold tracking-wide uppercase">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  MongoDB Atlas Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20 font-semibold tracking-wide uppercase">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  Offline Mode (Local Fallback)
                </span>
              )}
            </div>
          </div>

          {/* Direction Toggle Switch */}
          <div className="bg-zinc-900/80 border border-zinc-800/80 p-1.5 rounded-2xl flex relative shrink-0">
            <button
              id="dir-toggle-nugegoda"
              onClick={() => setDirection("to_nugegoda")}
              className={`flex-1 py-3 text-xs font-semibold rounded-xl transition-all duration-300 z-10 flex flex-col items-center gap-0.5 ${
                direction === "to_nugegoda"
                  ? "text-zinc-950 font-bold"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <span>To Nugegoda</span>
              <span className="text-[9px] opacity-70 font-normal">Pittugala → Nugegoda</span>
            </button>
            <button
              id="dir-toggle-pittugala"
              onClick={() => setDirection("to_pittugala")}
              className={`flex-1 py-3 text-xs font-semibold rounded-xl transition-all duration-300 z-10 flex flex-col items-center gap-0.5 ${
                direction === "to_pittugala"
                  ? "text-zinc-950 font-bold"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <span>To Pittugala</span>
              <span className="text-[9px] opacity-70 font-normal">Nugegoda → Pittugala</span>
            </button>
            
            {/* Sliding Background */}
            <div
              className={`absolute top-1.5 bottom-1.5 w-[calc(50%-6px)] bg-gradient-to-r from-emerald-400 to-teal-400 rounded-xl transition-all duration-300 ease-out shadow-[0_4px_12px_rgba(52,211,153,0.3)] ${
                direction === "to_pittugala" ? "left-[calc(50%+3px)]" : "left-1.5"
              }`}
            />
          </div>

          {/* BUS TIME SELECTOR */}
          <div className="w-full flex flex-col gap-2 shrink-0">
            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider px-1">Select Departure Time</span>
            <div className="w-full overflow-x-auto scrollbar-none flex items-center gap-2 pb-2 px-1">
              {schedule[direction]?.map((timeStr) => {
                const isSelected = selectedBusTime === timeStr;
                const isActualNext = actualNextBusTimeStr === timeStr;
                return (
                  <button
                    key={timeStr}
                    onClick={() => setSelectedBusTime(timeStr)}
                    className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                      isSelected
                        ? "bg-emerald-500 text-zinc-950 border-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.4)]"
                        : isActualNext
                        ? "bg-zinc-800 text-emerald-400 border-emerald-500/30 ring-1 ring-emerald-500/20"
                        : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:bg-zinc-800 hover:text-zinc-200"
                    }`}
                  >
                    {formatTo12Hour(timeStr)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* NEXT BUS MAIN CARD */}
          <div id="next-bus-card" className="relative overflow-hidden rounded-3xl bg-zinc-900 border border-zinc-800 shadow-xl transition-all duration-300 hover:border-zinc-700/80 shrink-0">
            {/* Subtle light effect top left */}
            <div className="absolute -top-12 -left-12 w-28 h-28 bg-emerald-500/10 rounded-full blur-xl pointer-events-none" />

            <div className="p-5 flex flex-col gap-3 relative z-10">
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/60 px-2.5 py-1 rounded-full border border-emerald-900/50">
                  {selectedBusTime === actualNextBusTimeStr ? "Next Bus Departure" : "Selected Departure"}
                </span>
                {nextBus?.isTomorrow && (
                  <span className="text-[10px] font-bold text-amber-400 bg-amber-950/40 px-2 py-0.5 rounded-full border border-amber-900/30">
                    TOMORROW
                  </span>
                )}
              </div>

              <div className="flex flex-col mt-1">
                <div className="text-4xl font-bold text-emerald-400 mt-1" style={{ color: "#34d399", display: "block" }}>
                  {nextBus ? formatTo12Hour(nextBus.timeStr) : "--:--"}
                </div>
                <div className="text-xs text-zinc-400 mt-2 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-zinc-500" />
                  <span>
                    {nextBus
                      ? `Arrives ${nextBus.isTomorrow ? "tomorrow" : "today"} • `
                      : ""}
                    Scheduled
                  </span>
                </div>
              </div>

              {/* Time Remaining & Estimated Arrival */}
              <div className="border-t border-zinc-800/80 pt-3 mt-1 flex flex-col gap-2">
                {estimatedArrivalTime && (
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-zinc-400 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse" />
                      Estimated Arrival
                    </span>
                    <span className="font-semibold text-blue-400 bg-blue-500/10 px-2 py-1 rounded-md flex items-center">
                      {formatTimeWithSeconds(estimatedArrivalTime)}
                      <span className="text-[9px] ml-1 opacity-75">
                        ({timeBlock} • +{offset}m)
                      </span>
                    </span>
                  </div>
                )}
                
                <div className="flex justify-between items-center text-xs">
                  <span className="text-zinc-400">Time to Bus Arrival</span>
                  <span className="font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded-md tabular-nums">
                    {isBusDeparted ? "Departing Now" : formatCountdown(timeToBusSeconds)}
                  </span>
                </div>
                
                {/* Bus is Here Button */}
                <button
                  onClick={handleBusArrived}
                  disabled={isLoggingArrival || !nextBus}
                  className="w-full mt-2 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-bold py-2.5 rounded-xl transition-all shadow-[0_4px_14px_rgba(16,185,129,0.3)] hover:shadow-[0_6px_20px_rgba(16,185,129,0.4)] disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isLoggingArrival ? (
                    <span className="animate-pulse">Logging Data...</span>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Bus is Here!
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* LEAVE HOUSE COUNTDOWN CARD */}
          <div
            id="countdown-card"
            className={`relative overflow-hidden rounded-3xl border transition-all duration-500 p-5 shrink-0 ${
              isBusDeparted
                ? "bg-zinc-950 border-zinc-900 text-zinc-500 opacity-60"
                : isUrgent
                ? "bg-gradient-to-br from-red-950/70 via-zinc-900 to-zinc-900 border-red-500/60 shadow-[0_0_20px_rgba(239,68,68,0.15)] animate-pulse-subtle"
                : isMissed
                ? "bg-gradient-to-br from-amber-950/60 via-zinc-900 to-zinc-900 border-amber-500/60 shadow-[0_0_20px_rgba(245,158,11,0.1)]"
                : "bg-zinc-900 border-zinc-800 shadow-xl"
            }`}
          >
            {/* Visual alert pulses */}
            {isUrgent && (
              <div className="absolute top-0 right-0 w-24 h-24 bg-red-500/10 rounded-full blur-xl pointer-events-none" />
            )}

            <div className="flex flex-col gap-4 relative z-10">
              
              {/* Card Header & Status Badge */}
              <div className="flex justify-between items-start">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Departure Planner
                  </span>
                  <h3 className="text-base font-bold text-white">
                    {isBusDeparted
                      ? "Bus Departed"
                      : isUrgent
                      ? "Time to Run!"
                      : isMissed
                      ? "Running Late!"
                      : "Departure Window"}
                  </h3>
                </div>
                
                {/* Status Badges */}
                {!isBusDeparted && (
                  <div>
                    {isUrgent ? (
                      <span className="flex items-center gap-1 text-[10px] font-extrabold text-red-400 bg-red-950/80 border border-red-500/40 px-2.5 py-1 rounded-full animate-bounce">
                        <AlertCircle className="w-3 h-3 text-red-400" />
                        LEAVE NOW
                      </span>
                    ) : isMissed ? (
                      <span className="flex items-center gap-1 text-[10px] font-extrabold text-amber-400 bg-amber-950/80 border border-amber-500/40 px-2.5 py-1 rounded-full">
                        <AlertTriangle className="w-3 h-3 text-amber-400" />
                        HURRY UP
                      </span>
                    ) : (
                      <span className="text-[10px] font-extrabold text-zinc-400 bg-zinc-800 px-2.5 py-1 rounded-full border border-zinc-700">
                        ON TIME
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Leave Time display */}
              <div className="flex items-baseline justify-between py-1">
                <div className="flex flex-col">
                  <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wide">
                    Leave House At
                  </span>
                  <span className="text-2xl font-bold mt-0.5" style={{ color: isUrgent ? "#f87171" : isMissed ? "#fbbf24" : "#ffffff", display: "block" }}>
                    {leaveTime ? formatTo12Hour(
                      `${String(leaveTime.getHours()).padStart(2, "0")}:${String(leaveTime.getMinutes()).padStart(2, "0")}`
                    ) : "--:--"}
                  </span>
                </div>

                <div className="text-right flex flex-col items-end">
                  <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wide">
                    {isMissed ? "Overdue By" : "Countdown"}
                  </span>
                  <span className="text-3xl font-bold mt-0.5" style={{ color: isUrgent ? "#ef4444" : isMissed ? "#f59e0b" : "#2dd4bf", display: "block" }}>
                    {isBusDeparted ? "--" : formatCountdown(timeToLeaveSeconds)}
                  </span>
                </div>
              </div>

              {/* Description status message */}
              <p className={`text-xs ${
                isUrgent ? "text-red-300" : isMissed ? "text-amber-300" : "text-zinc-400"
              }`}>
                {isBusDeparted
                  ? "The bus has already left. Check the schedule list below for the next route."
                  : isUrgent
                  ? `Leave immediately! You have less than ${Math.ceil(timeToLeaveSeconds / 60)} minutes left to walk to the stop.`
                  : isMissed
                  ? `You are past your ideal leaving window. The bus is arriving in ${Math.ceil(timeToBusSeconds / 60)} minutes.`
                  : `Walk buffer set to ${walkingTime} minutes. You will arrive at the stop 2 minutes before the bus.`}
              </p>

              {/* Slider for Walking Time */}
              <div className="border-t border-zinc-800/80 pt-4 mt-1 flex flex-col gap-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-zinc-400 font-medium flex items-center gap-1">
                    <Footprints className="w-3.5 h-3.5 text-zinc-500" />
                    Walking Time to Stop
                  </span>
                  <span className="font-bold text-teal-400 bg-teal-950/60 px-2 py-0.5 rounded-full border border-teal-900/50">
                    {walkingTime} minutes
                  </span>
                </div>

                {/* Styled Range Slider */}
                <div className="flex items-center gap-4">
                  <input
                    type="range"
                    min="1"
                    max="30"
                    value={walkingTime}
                    onChange={(e) => setWalkingTimes(prev => ({ ...prev, [direction]: Number(e.target.value) }))}
                    className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-teal-400 focus:outline-none"
                  />
                </div>

                {/* Presets Button Row */}
                <div className="grid grid-cols-4 gap-2">
                  {walkingPresets.map((preset) => (
                    <button
                      key={preset}
                      onClick={() => setWalkingTimes(prev => ({ ...prev, [direction]: preset }))}
                      className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-all ${
                        walkingTime === preset
                          ? "bg-teal-400 text-zinc-950 font-bold shadow-[0_2px_8px_rgba(45,212,191,0.2)]"
                          : "bg-zinc-800/60 border border-zinc-700/50 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800"
                      }`}
                    >
                      {preset}m
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* SCHEDULE LIST SECTION */}
          <div className="mt-1 flex flex-col gap-2 shrink-0">
            <button
              onClick={() => setIsScheduleOpen(!isScheduleOpen)}
              className="flex justify-between items-center bg-zinc-900 border border-zinc-800 px-5 py-4 rounded-2xl text-sm font-bold text-white transition-all hover:bg-zinc-900/80 hover:border-zinc-700/60"
            >
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-400" />
                <span>Today's Schedule</span>
                <span className="text-[10px] bg-zinc-800 text-zinc-400 px-2 py-0.5 rounded-full border border-zinc-700 font-semibold font-mono">
                  {scheduleItems.length} Buses
                </span>
              </div>
              {isScheduleOpen ? (
                <ChevronUp className="w-4 h-4 text-zinc-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-zinc-400" />
              )}
            </button>

            {/* Collapsible body */}
            {isScheduleOpen && (
              <div className="bg-zinc-900/60 border border-zinc-900/80 rounded-2xl overflow-hidden p-3 flex flex-col gap-1.5 transition-all max-h-[300px] overflow-y-auto scrollbar-thin">
                {scheduleItems.map((item, idx) => {
                  const isNext = item.status === "next";
                  const isPast = item.status === "past";

                  return (
                    <div
                      key={idx}
                      className={`flex justify-between items-center py-2 px-3 rounded-xl transition-all ${
                        isNext
                          ? "bg-gradient-to-r from-emerald-950/80 to-zinc-900 border border-emerald-500/40 shadow-[0_2px_8px_rgba(16,185,129,0.08)]"
                          : isPast
                          ? "opacity-45 line-through text-zinc-500"
                          : "hover:bg-zinc-900/40 text-zinc-300"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        {isPast ? (
                          <CheckCircle2 className="w-4 h-4 text-zinc-600" />
                        ) : isNext ? (
                          <div className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                          </div>
                        ) : (
                          <div className="w-2 h-2 rounded-full bg-zinc-700" />
                        )}
                        <span className={`text-sm font-semibold font-mono tabular-nums ${
                          isNext ? "text-emerald-400" : ""
                        }`}>
                          {item.formatted}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {isEditorOpen && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveTime(item.timeStr);
                            }}
                            className="p-1.5 bg-red-950/40 hover:bg-red-500/20 border border-red-900/30 rounded-lg text-red-400 transition-colors"
                            title="Delete this departure"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        )}
                        {isPast && (
                          <span className="text-[9px] font-bold uppercase text-zinc-500 border border-zinc-800 px-1.5 py-0.5 rounded">
                            Passed
                          </span>
                        )}
                        {isNext && (
                          <span className="text-[9px] font-extrabold uppercase text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded-full border border-emerald-900/60 tracking-wider">
                            Next Bus
                          </span>
                        )}
                        {!isPast && !isNext && (
                          <span className="text-[9px] font-bold text-zinc-500 bg-zinc-800 px-1.5 py-0.5 rounded">
                            Scheduled
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Editor Toggle and Add Form */}
                <div className="border-t border-zinc-800/80 pt-2.5 mt-1 flex flex-col gap-2">
                  <div className="flex justify-between items-center px-1">
                    <button
                      onClick={() => setIsEditorOpen(!isEditorOpen)}
                      className="text-[11px] font-bold text-teal-400 hover:text-teal-300 flex items-center gap-1 transition-all"
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                      {isEditorOpen ? "Close Editor" : "Manage Schedule"}
                    </button>
                    {isSaving && (
                      <span className="text-[10px] text-zinc-500 animate-pulse">Saving to DB...</span>
                    )}
                  </div>

                  {isEditorOpen && (
                    <div className="bg-zinc-900 border border-zinc-800 p-2 rounded-xl flex items-center gap-2 mt-1">
                      <input
                        type="time"
                        value={newTime}
                        onChange={(e) => setNewTime(e.target.value)}
                        className="bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-teal-500 flex-1 font-mono"
                      />
                      <button
                        onClick={() => handleAddTime(newTime)}
                        className="bg-teal-400 hover:bg-teal-300 text-zinc-950 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-[0_2px_8px_rgba(45,212,191,0.2)]"
                      >
                        Add Time
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* DEVELOPER SIMULATION DASHBOARD */}
          <div className="mt-3 border border-dashed border-zinc-800 rounded-3xl p-4 bg-zinc-950/50 flex flex-col gap-3 shrink-0">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-zinc-400 flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-500" />
                Time Simulation controls
              </span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={simulationEnabled}
                  onChange={(e) => setSimulationEnabled(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-zinc-400 after:border-zinc-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-500 peer-checked:after:bg-zinc-950"></div>
              </label>
            </div>

            {simulationEnabled && (
              <div className="flex flex-col gap-3 bg-zinc-900/40 p-3 rounded-2xl border border-zinc-800/80 animate-fadeIn">
                <p className="text-[10px] text-zinc-400">
                  Override system time to verify schedule transitions and urgent countdown states.
                </p>
                <div className="flex items-center gap-3">
                  <div className="flex-1 flex flex-col gap-1">
                    <span className="text-[9px] font-semibold text-zinc-500 uppercase">Hour (24h)</span>
                    <select
                      value={simHours}
                      onChange={(e) => setSimHours(e.target.value)}
                      className="bg-zinc-800 border border-zinc-700 rounded-xl px-2 py-1.5 text-xs text-white focus:ring-1 focus:ring-amber-500 focus:outline-none font-mono"
                    >
                      {Array.from({ length: 24 }).map((_, i) => {
                        const h = String(i).padStart(2, "0");
                        return <option key={h} value={h}>{h}</option>;
                      })}
                    </select>
                  </div>
                  <div className="flex-1 flex flex-col gap-1">
                    <span className="text-[9px] font-semibold text-zinc-500 uppercase">Minute</span>
                    <select
                      value={simMinutes}
                      onChange={(e) => setSimMinutes(e.target.value)}
                      className="bg-zinc-800 border border-zinc-700 rounded-xl px-2 py-1.5 text-xs text-white focus:ring-1 focus:ring-amber-500 focus:outline-none font-mono"
                    >
                      {Array.from({ length: 60 }).map((_, i) => {
                        const m = String(i).padStart(2, "0");
                        return <option key={m} value={m}>{m}</option>;
                      })}
                    </select>
                  </div>
                </div>

                {/* Quick Sim Presets */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[9px] font-semibold text-zinc-500 uppercase">Test Scenarios</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setQuickSim("06", "15")}
                      className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 py-1.5 px-2 rounded-lg text-[10px] font-medium flex items-center justify-between"
                    >
                      <span>Morning Rush</span>
                      <span className="text-[9px] font-mono text-amber-400">06:15</span>
                    </button>
                    <button
                      onClick={() => setQuickSim("12", "18")}
                      className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 py-1.5 px-2 rounded-lg text-[10px] font-medium flex items-center justify-between"
                    >
                      <span>Mid-day Bus</span>
                      <span className="text-[9px] font-mono text-amber-400">12:18</span>
                    </button>
                    <button
                      onClick={() => setQuickSim("17", "03")}
                      className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 py-1.5 px-2 rounded-lg text-[10px] font-medium flex items-center justify-between"
                    >
                      <span>Urgent: 5m left</span>
                      <span className="text-[9px] font-mono text-amber-400">17:03</span>
                    </button>
                    <button
                      onClick={() => setQuickSim("19", "00")}
                      className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 py-1.5 px-2 rounded-lg text-[10px] font-medium flex items-center justify-between"
                    >
                      <span>EndOfDay / Tomorrow</span>
                      <span className="text-[9px] font-mono text-amber-400">19:00</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

        </div>

        {/* Home Indicator line (iOS native aesthetic) */}
        <div className="pb-2 pt-1 flex justify-center bg-zinc-950">
          <div className="w-32 h-1 bg-zinc-800 rounded-full" />
        </div>
      </div>
      
      {/* Footer Info for Desktop view */}
      <div className="mt-4 text-center hidden sm:block">
        <p className="text-xs text-zinc-500">
          Route 689 Bus Schedule & Departure Assistant • Sri Lanka
        </p>
      </div>

    </div>
  );
}
