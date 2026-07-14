"use server";

import dbConnect from "@/lib/db";
import TripLog from "@/models/TripLog";

function getTimeBlock(scheduledTime: string): "Morning Rush" | "Midday" | "Evening Rush" | "Other" {
  const [hourStr, minStr] = scheduledTime.split(":");
  const hour = parseInt(hourStr, 10);
  const min = parseInt(minStr, 10);
  const totalMins = hour * 60 + min;

  // 07:00 (420) to 10:00 (600)
  if (totalMins >= 420 && totalMins <= 600) return "Morning Rush";
  // 10:01 (601) to 14:00 (840)
  if (totalMins >= 601 && totalMins <= 840) return "Midday";
  // 14:01 (841) to 18:00 (1080)
  if (totalMins >= 841 && totalMins <= 1080) return "Evening Rush";

  return "Other";
}

export async function logBusArrival(scheduledTime: string) {
  try {
    await dbConnect();
    const actualArrivalTime = new Date();
    
    // Calculate scheduled date time for today
    const [h, m] = scheduledTime.split(":").map(Number);
    const scheduledDateTime = new Date(actualArrivalTime);
    scheduledDateTime.setHours(h, m, 0, 0);

    // If the bus arrived before the scheduled time but it's very early, 
    // it could be a midnight wrap-around issue, but assuming same-day for simplicity.
    const offsetMs = actualArrivalTime.getTime() - scheduledDateTime.getTime();
    const offsetMinutes = Math.round(offsetMs / 60000);

    const timeBlock = getTimeBlock(scheduledTime);
    const dayOfWeek = actualArrivalTime.getDay();

    await TripLog.create({
      scheduledDepartureTime: scheduledTime,
      actualArrivalTime,
      offsetMinutes,
      dayOfWeek,
      timeBlock,
    });

    return { success: true };
  } catch (error: any) {
    console.error("Error logging bus arrival:", error);
    return { success: false, error: error.message };
  }
}

export type PredictedOffsets = {
  "Morning Rush": number;
  "Midday": number;
  "Evening Rush": number;
  "Other": number;
};

export async function getPredictedOffsets(): Promise<PredictedOffsets> {
  const fallbacks: PredictedOffsets = {
    "Morning Rush": 25,
    "Midday": 15,
    "Evening Rush": 30,
    "Other": 10,
  };

  try {
    await dbConnect();

    // Group by timeBlock and calculate average offset
    const aggregation = await TripLog.aggregate([
      {
        $group: {
          _id: "$timeBlock",
          avgOffset: { $avg: "$offsetMinutes" },
        },
      },
    ]);

    const result: PredictedOffsets = { ...fallbacks };

    aggregation.forEach((item) => {
      // If we have actual data, use it over the fallback
      if (item._id && typeof item.avgOffset === 'number') {
        result[item._id as keyof PredictedOffsets] = Math.round(item.avgOffset);
      }
    });

    return result;
  } catch (error) {
    console.error("Error fetching predicted offsets:", error);
    // If DB fails or is not connected, return fallbacks
    return fallbacks;
  }
}
