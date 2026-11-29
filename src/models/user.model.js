import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
{
username: {
type: String,
required: [true, "Username is required"],
trim: true,
lowercase: true,
minlength: [3, "Username must be at least 3 characters"],
maxlength: [30, "Username cannot exceed 30 characters"],
unique: true,
},

fullname: {
  type: String,
  required: [true, "Full name is required"],
  trim: true,
  maxlength: [100, "Full name cannot exceed 100 characters"],
},

address: {
  type: String,
  trim: true,
  maxlength: [300, "Address cannot exceed 300 characters"],
},

email: {
  type: String,
  required: [true, "Email is required"],
  trim: true,
  lowercase: true,
  unique: true,
  match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Please provide a valid email"],
},

password: {
  type: String,
  required: [true, "Password is required"],
  minlength: [6, "Password must be at least 6 characters"],
  select: false,
},

profileImage: {
  type: String,
  default: null,
},

phoneNumber: {
  type: String,
  minlength: [10, "Phone number must be at least 10 characters"],
  maxlength: [10, "Phone number must be at most 10 characters"],
},

onBoarded: {
  type: Boolean,
  default: false,
},

},
{
timestamps: true,
}
);

const User = mongoose.model("User", userSchema);

export default User;