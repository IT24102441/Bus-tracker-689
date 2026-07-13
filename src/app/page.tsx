import type { Metadata, Viewport } from "next";
import BusReminderApp from "@/components/BusReminderApp";

export const metadata: Metadata = {
  title: "Route 689 Bus Tracker & Departure Reminder",
  description: "Never miss the Route 689 bus. Real-time arrival calculations, walking time planner, and urgent countdown alerts for Pittugala and Nugegoda.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function Home() {
  return (
    <main className="flex-1 flex flex-col bg-zinc-950">
      <BusReminderApp />
    </main>
  );
}
