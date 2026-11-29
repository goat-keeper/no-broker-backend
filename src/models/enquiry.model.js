import mongoose from "mongoose";

const enquirySchema = new mongoose.Schema(
  {
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      required: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    senderName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    senderPhone: {
      type: String,
      required: true,
      trim: true,
      match: /^\d{10}$/,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: ["new", "contacted", "closed"],
      default: "new",
      required: true,
    },
  },
  { timestamps: true }
);

enquirySchema.index({ ownerId: 1, createdAt: -1, _id: -1 });
enquirySchema.index({ senderId: 1, createdAt: -1, _id: -1 });

const Enquiry = mongoose.model("Enquiry", enquirySchema);

export default Enquiry;
