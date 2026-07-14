import { useState, useEffect, useMemo } from "react";

export interface BusSchedule {
  to_nugegoda: string[]; // Pittugala to Nugegoda
  to_pittugala: string[]; // Nugegoda to Pittugala
}

export const BUS_SCHEDULE: BusSchedule = {
  to_nugegoda: [
    "06:00", "06:25", "06:55", "07:15", "08:20", "09:00", "09:35", "10:10", "10:45", "11:50",
    "12:25", "13:10", "13:45", "14:20", "15:00", "16:20", "16:55", "17:30", "18:15"
  ],
  to_pittugala: [
    "07:00", "07:30", "08:00", "08:40", "09:10", "09:40", "10:02", "10:38", "11:14", "11:50",
    "12:26", "13:26", "14:14", "14:50", "15:26", "16:02", "16:40", "17:10"
  ]
};

// Helper to format 24h string to 12h AM/PM
export function formatTo12Hour(timeStr: string): string {
  const [hoursStr, minutesStr] = timeStr.split(":");
  const hours = parseInt(hoursStr, 10);
  const ampm = hours >= 12 ? "PM" : "AM";
  const displayHours = hours % 12 === 0 ? 12 : hours % 12;
  return `${displayHours}:${minutesStr} ${ampm}`;
}

export interface BusTimeItem {
  timeStr: string;
  formatted: string;
  date: Date;
  status: "past" | "next" | "future";
  isTomorrow: boolean;
}

export interface UseBusReminderProps {
  direction: "to_nugegoda" | "to_pittugala";
  walkingTime: number; // in minutes
  simulationEnabled: boolean;
  simulationTimeStr: string; // "HH:MM" format
  customSchedule?: BusSchedule;
  predictedOffsets?: Record<string, number>;
  selectedBusTime?: string | null;
}

function getTimeBlock(scheduledTime: string): "Morning Rush" | "Midday" | "Evening Rush" | "Other" {
  const [hourStr, minStr] = scheduledTime.split(":");
  const hour = parseInt(hourStr, 10);
  const min = parseInt(minStr, 10);
  const totalMins = hour * 60 + min;

  if (totalMins >= 420 && totalMins <= 600) return "Morning Rush";
  if (totalMins >= 601 && totalMins <= 840) return "Midday";
  if (totalMins >= 841 && totalMins <= 1080) return "Evening Rush";
  return "Other";
}

export function useBusReminder({
  direction,
  walkingTime,
  simulationEnabled,
  simulationTimeStr,
  customSchedule,
  predictedOffsets,
  selectedBusTime,
}: UseBusReminderProps) {
  const [systemTime, setSystemTime] = useState<Date>(() => new Date());

  // Update clock every second
  useEffect(() => {
    const timer = setInterval(() => {
      setSystemTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Compute the "active" current time (takes simulation into account)
  const currentTime = useMemo(() => {
    if (!simulationEnabled) {
      return systemTime;
    }
    
    // Parse simulated HH:MM relative to today's date
    const [simHours, simMinutes] = simulationTimeStr.split(":").map(Number);
    const date = new Date(systemTime);
    date.setHours(simHours || 0, simMinutes || 0, 0, 0);
    return date;
  }, [systemTime, simulationEnabled, simulationTimeStr]);

  // Create a time reference that only changes once per minute
  // This prevents recreating the entire schedule array every single second.
  const currentMinuteMs = useMemo(() => {
    const d = new Date(currentTime);
    d.setSeconds(0, 0);
    return d.getTime();
  }, [currentTime]);

  // Heavy logic to calculate schedules (only re-runs when the minute changes)
  const baseData = useMemo(() => {
    const times = (customSchedule || BUS_SCHEDULE)[direction] || [];
    const today = new Date(currentMinuteMs);
    
    // Build list of all buses for today
    const scheduleItemsToday: BusTimeItem[] = times.map((timeStr) => {
      const [h, m] = timeStr.split(":").map(Number);
      const date = new Date(today);
      date.setHours(h, m, 0, 0);
      return {
        timeStr,
        formatted: formatTo12Hour(timeStr),
        date,
        status: "future",
        isTomorrow: false,
      };
    });

    // Find the real next bus today based on time
    let realNextBusIndex = scheduleItemsToday.findIndex(
      (item) => item.date.getTime() > currentMinuteMs
    );

    let nextBusIndex = realNextBusIndex;
    let actualNextBusTimeStr: string | null = null;

    if (realNextBusIndex !== -1) {
      actualNextBusTimeStr = scheduleItemsToday[realNextBusIndex].timeStr;
    } else if (times.length > 0) {
      actualNextBusTimeStr = times[0]; // First bus tomorrow
    }

    if (selectedBusTime) {
      const selectedIndex = scheduleItemsToday.findIndex((item) => item.timeStr === selectedBusTime);
      if (selectedIndex !== -1) {
        nextBusIndex = selectedIndex;
      }
    }

    let nextBusItem: BusTimeItem | null = null;
    let scheduleItems: BusTimeItem[] = [];

    if (nextBusIndex !== -1) {
      // We have a targeted bus today
      nextBusItem = scheduleItemsToday[nextBusIndex];
      
      scheduleItems = scheduleItemsToday.map((item, idx) => {
        let status: "past" | "next" | "future" = "future";
        if (idx < realNextBusIndex && realNextBusIndex !== -1) {
           // still mark physically past buses as past
          status = "past";
        }
        if (idx === nextBusIndex) {
          status = "next"; // Highlight selected bus
        }
        return { ...item, status };
      });
    } else if (times.length > 0) {
      // No more buses today (and no manual selection). The next bus is the first bus tomorrow.
      const firstTimeStr = times[0];
      const [h, m] = firstTimeStr.split(":").map(Number);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(h, m, 0, 0);

      nextBusItem = {
        timeStr: firstTimeStr,
        formatted: formatTo12Hour(firstTimeStr),
        date: tomorrow,
        status: "next",
        isTomorrow: true,
      };

      // All of today's scheduled buses are past
      scheduleItems = scheduleItemsToday.map((item) => ({
        ...item,
        status: "past",
      }));
    }

    if (!nextBusItem) {
        return {
            nextBusItem: null,
            scheduleItems: [],
            leaveTimeDate: null,
            estimatedArrivalTime: null,
            tb: "Other",
            offset: 0,
        }
    }

    // Baseline origin departure time
    const nextBusDate = nextBusItem.date;

    // Predict Estimated Arrival
    const tb = getTimeBlock(nextBusItem.timeStr);
    const offset = predictedOffsets ? (predictedOffsets[tb] || 0) : 0;
    const estimatedArrivalTime = new Date(nextBusDate.getTime() + offset * 60000);

    // Calculate leaving time
    // Leave time is the ESTIMATED arrival minus walkingTime (converted to ms)
    const leaveTimeDate = new Date(estimatedArrivalTime.getTime() - walkingTime * 60000);

    return {
      nextBusItem,
      scheduleItems,
      leaveTimeDate,
      estimatedArrivalTime,
      tb,
      offset,
      actualNextBusTimeStr,
    };
  }, [direction, currentMinuteMs, walkingTime, customSchedule, predictedOffsets, selectedBusTime]);

  // Fast logic for per-second countdowns
  const countdowns = useMemo(() => {
    if (!baseData.nextBusItem || !baseData.estimatedArrivalTime || !baseData.leaveTimeDate) {
      return {
        timeToBusSeconds: 0,
        timeToLeaveSeconds: 0,
        isUrgent: false,
        isMissed: false,
        isBusDeparted: false,
      };
    }

    // Calculate countdowns in seconds based on ESTIMATED arrival
    const timeToBusSeconds = Math.max(0, Math.floor((baseData.estimatedArrivalTime.getTime() - currentTime.getTime()) / 1000));
    const timeToLeaveSeconds = Math.floor((baseData.leaveTimeDate.getTime() - currentTime.getTime()) / 1000);

    // Determine status flags
    const isUrgent = timeToLeaveSeconds <= 300 && timeToLeaveSeconds > 0; // <= 5 minutes left to leave
    const isMissed = timeToLeaveSeconds <= 0 && timeToBusSeconds > 0; // Past leave time, but bus hasn't arrived
    const isBusDeparted = timeToBusSeconds <= 0;

    return {
      timeToBusSeconds,
      timeToLeaveSeconds,
      isUrgent,
      isMissed,
      isBusDeparted,
    };
  }, [currentTime, baseData]);

  return {
    currentTime,
    nextBus: baseData.nextBusItem,
    scheduleItems: baseData.scheduleItems,
    leaveTime: baseData.leaveTimeDate,
    estimatedArrivalTime: baseData.estimatedArrivalTime,
    timeBlock: baseData.tb,
    offset: baseData.offset,
    actualNextBusTimeStr: baseData.actualNextBusTimeStr,
    ...countdowns,
  };
}


