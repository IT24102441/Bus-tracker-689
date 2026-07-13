# Route 689 Bus Tracker & Departure Reminder

A native-feel, mobile-first Web Application designed to track Sri Lankan bus Route 689 between **Pittugala** and **Nugegoda**. It helps commuters plan their departures with dynamic walking-time countdowns and live notifications.

---

## 📱 Features

- **Direction Toggle**: Instantly switch route calculations between **To Nugegoda** (Pittugala → Nugegoda) and **To Pittugala** (Nugegoda → Pittugala).
- **Independent Walking Buffers**: Save separate walking time requirements for each direction (e.g., walk time to Pittugala stop vs Nugegoda stop) using interactive sliders and presets.
- **Departure Window Planner**: Calculates precisely when to leave the house to reach the stop 2 minutes before the bus arrives.
- **Urgent Alerts**: Visual styling changes (pulsing red cards and alert badges) when the departure countdown is under 5 minutes.
- **Collapsible Schedule List**: View the entire daily timetable with past buses grayed out and the immediate next bus highlighted in emerald.
- **Developer Simulation Console**: Fast-forward system time to test schedule transitions, next-day Rollovers, and countdown alerts.

---

## 📅 Route 689 Schedule

### Pittugala to Nugegoda (Morning / Afternoon / Evening)
`06:00` | `06:25` | `06:55` | `07:15` | `08:20` | `09:00` | `09:35` | `10:10` | `10:45` | `11:50` | `12:25` | `13:10` | `13:45` | `14:20` | `15:00` | `16:20` | `16:55` | `17:30` | `18:15`

### Nugegoda to Pittugala (Morning / Afternoon / Evening)
`07:00` | `07:30` | `08:00` | `08:40` | `09:10` | `09:40` | `10:02` | `10:38` | `11:14` | `11:50` | `12:26` | `13:26` | `14:14` | `14:50` | `15:26` | `16:02` | `16:40` | `17:10`

---

## 🛠️ Tech Stack

- **Framework**: Next.js 15+ (App Router)
- **Library**: React 19
- **Styling**: Tailwind CSS v4 (with custom `@theme` animation configurations)
- **Icons**: Lucide React
- **Hosting/Deployment**: Vercel

---

## 🚀 Getting Started

### 1. Clone the repository
```bash
git clone https://github.com/Ginura1256/689.git
cd 689
```

### 2. Install dependencies
```bash
npm install
```

### 3. Run the development server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to see the application.

### 4. Create a production build
```bash
npm run build
npm run start
```
