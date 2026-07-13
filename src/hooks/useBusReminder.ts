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
}

export function useBusReminder({
  direction,
  walkingTime,
  simulationEnabled,
  simulationTimeStr,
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

  // Main logic to calculate schedules and countdowns
  const data = useMemo(() => {
    const times = BUS_SCHEDULE[direction];
    const today = new Date(currentTime);
    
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

    // Find the next bus today
    let nextBusIndex = scheduleItemsToday.findIndex(
      (item) => item.date.getTime() > currentTime.getTime()
    );

    let nextBusItem: BusTimeItem | null = null;
    let scheduleItems: BusTimeItem[] = [];

    if (nextBusIndex !== -1) {
      // There is a bus remaining today!
      nextBusItem = scheduleItemsToday[nextBusIndex];
      
      scheduleItems = scheduleItemsToday.map((item, idx) => {
        let status: "past" | "next" | "future" = "future";
        if (idx < nextBusIndex) {
          status = "past";
        } else if (idx === nextBusIndex) {
          status = "next";
        }
        return { ...item, status };
      });
    } else {
      // No more buses today. The next bus is the first bus tomorrow.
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

    // Calculate leaving time
    // Leave time is nextBusItem.date minus walkingTime (converted to ms)
    const nextBusDate = nextBusItem.date;
    const leaveTimeDate = new Date(nextBusDate.getTime() - walkingTime * 60000);

    // Calculate countdowns in seconds
    const timeToBusSeconds = Math.max(0, Math.floor((nextBusDate.getTime() - currentTime.getTime()) / 1000));
    const timeToLeaveSeconds = Math.floor((leaveTimeDate.getTime() - currentTime.getTime()) / 1000);

    // Determine status flags
    const isUrgent = timeToLeaveSeconds <= 300 && timeToLeaveSeconds > 0; // <= 5 minutes left to leave
    const isMissed = timeToLeaveSeconds <= 0 && timeToBusSeconds > 0; // Past leave time, but bus hasn't arrived
    const isBusDeparted = timeToBusSeconds <= 0;

    return {
      nextBus: nextBusItem,
      scheduleItems,
      leaveTime: leaveTimeDate,
      timeToBusSeconds,
      timeToLeaveSeconds,
      isUrgent,
      isMissed,
      isBusDeparted,
    };
  }, [direction, currentTime, walkingTime]);

  return {
    currentTime,
    ...data,
  };
}
