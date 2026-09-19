import mongoose, { Document, Schema, Types } from "mongoose";

export interface IReminder extends Document {
    userId: Types.ObjectId;
    contentId?: Types.ObjectId;
    text: string;
    dueAt: Date;
    status: "pending" | "sent" | "cancelled";
    createdAt?: Date;
    updatedAt?: Date;
}

const ReminderSchema = new Schema<IReminder>(
    {
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        contentId: { type: Schema.Types.ObjectId, ref: "Content" },
        text: { type: String, required: true, maxlength: 1000 },
        dueAt: { type: Date, required: true },
        status: {
            type: String,
            enum: ["pending", "sent", "cancelled"],
            default: "pending",
        },
    },
    { timestamps: true }
);

ReminderSchema.index({ userId: 1, dueAt: 1, status: 1 });

export default mongoose.model<IReminder>("Reminder", ReminderSchema);