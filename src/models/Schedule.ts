import mongoose, { Schema, Document } from "mongoose";

export interface ISchedule extends Document {
  direction: "to_nugegoda" | "to_pittugala";
  times: string[];
  createdAt: Date;
  updatedAt: Date;
}

const ScheduleSchema: Schema = new Schema(
  {
    direction: {
      type: String,
      required: true,
      unique: true,
      enum: ["to_nugegoda", "to_pittugala"],
    },
    times: {
      type: [String],
      required: true,
    },
  },
  { timestamps: true }
);

export default mongoose.models.Schedule || mongoose.model<ISchedule>("Schedule", ScheduleSchema);
