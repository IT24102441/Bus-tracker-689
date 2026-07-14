import { NextResponse } from "next/server";
import dbConnect from "@/lib/db";
import Schedule from "@/models/Schedule";

const DEFAULT_SCHEDULE = {
  to_nugegoda: [
    "06:00", "06:25", "06:55", "07:15", "08:20", "09:00", "09:35", "10:10", "10:45", "11:50",
    "12:25", "13:10", "13:45", "14:20", "15:00", "16:20", "16:55", "17:30", "18:15"
  ],
  to_pittugala: [
    "07:00", "07:30", "08:00", "08:40", "09:10", "09:40", "10:02", "10:38", "11:14", "11:50",
    "12:26", "13:26", "14:14", "14:50", "15:26", "16:02", "16:40", "17:10"
  ]
};

export async function GET() {
  try {
    const conn = await dbConnect();
    if (!conn) {
      return NextResponse.json({ source: "fallback", data: DEFAULT_SCHEDULE });
    }

    let schedules = await Schedule.find({});
    
    // Auto-seed if database schedule collection is empty
    if (schedules.length === 0) {
      await Schedule.create([
        { direction: "to_nugegoda", times: DEFAULT_SCHEDULE.to_nugegoda },
        { direction: "to_pittugala", times: DEFAULT_SCHEDULE.to_pittugala }
      ]);
      schedules = await Schedule.find({});
    }

    const result = {
      to_nugegoda: schedules.find(s => s.direction === "to_nugegoda")?.times || DEFAULT_SCHEDULE.to_nugegoda,
      to_pittugala: schedules.find(s => s.direction === "to_pittugala")?.times || DEFAULT_SCHEDULE.to_pittugala
    };

    return NextResponse.json({ source: "mongodb", data: result });
  } catch (error: any) {
    console.error("Database connection/retrieval failed, serving fallback schedule:", error);
    return NextResponse.json(
      { source: "fallback", data: DEFAULT_SCHEDULE, error: error.message },
      { status: 200 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const conn = await dbConnect();
    if (!conn) {
      return NextResponse.json(
        { error: "Database not connected. Please define MONGODB_URI in your .env.local file." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { direction, times } = body;

    if (!direction || !Array.isArray(times)) {
      return NextResponse.json(
        { error: "Invalid request payload. 'direction' and 'times' are required." },
        { status: 400 }
      );
    }

    if (direction !== "to_nugegoda" && direction !== "to_pittugala") {
      return NextResponse.json({ error: "Invalid direction value." }, { status: 400 });
    }

    // Validate times format (HH:MM)
    const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    const validTimes = times
      .map(t => String(t).trim())
      .filter(t => timeRegex.test(t));

    // Sort times ascending
    validTimes.sort();

    const updated = await Schedule.findOneAndUpdate(
      { direction },
      { times: validTimes },
      { upsert: true, new: true }
    );

    return NextResponse.json({ success: true, direction, times: updated.times });
  } catch (error: any) {
    console.error("Database update failed:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
