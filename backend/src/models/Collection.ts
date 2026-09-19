import mongoose, { Document, Schema, Types } from "mongoose";

export interface ICollection extends Document {
    userId: Types.ObjectId;
    name: string;
    parentId?: Types.ObjectId;
    itemIds: Types.ObjectId[];
}

const CollectionSchema = new Schema<ICollection>(
    {
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        name: { type: String, required: true, trim: true, maxlength: 100 },
        parentId: { type: Schema.Types.ObjectId, ref: "Collection" },
        itemIds: [{ type: Schema.Types.ObjectId, ref: "Content" }],
    },
    { timestamps: true }
);
CollectionSchema.index({ userId: 1, parentId: 1 });

export default mongoose.model<ICollection>("Collection", CollectionSchema);