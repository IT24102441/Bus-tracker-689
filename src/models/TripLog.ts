import mongoose, { Schema, Document } from "mongoose";

export interface ITripLog extends Document {
  scheduledDepartureTime: string;
  actualArrivalTime: Date;
  offsetMinutes: number;
  dayOfWeek: number;
  timeBlock: "Morning Rush" | "Midday" | "Evening Rush" | "Other";
}

const TripLogSchema: Schema = new Schema(
  {
    scheduledDepartureTime: {
      type: String,
      required: true,
    },
    actualArrivalTime: {
      type: Date,
      required: true,
    },
    offsetMinutes: {
      type: Number,
      required: true,
    },
    dayOfWeek: {
      type: Number, // 0-6
      required: true,
    },
    timeBlock: {
      type: String,
      required: true,
      enum: ["Morning Rush", "Midday", "Evening Rush", "Other"],
    },
  },
  { timestamps: true }
);

export default mongoose.models.TripLog || mongoose.model<ITripLog>("TripLog", TripLogSchema);
