import User from "../models/user.model.js";

import { comparePassword, hashPassword } from "../lib/hash.js";
import { signAccessToken, verifyAccessToken } from "../lib/jwt.js";

export async function registerUser(userData) {
const user = new User(userData);

await user.validate();

user.password = await hashPassword(user.password);

await user.save();

return {
user: toPublicUser(user),
token: signAccessToken({ userId: user._id }),
};
}

export async function authenticateUser(email, password) {
const normalizedEmail = email.trim().toLowerCase();
const user = await User.findOne({ email: normalizedEmail }).select("+password");

if (!user || !(await comparePassword(password, user.password))) {
const error = new Error("Invalid email or password");
error.statusCode = 401;
throw error;
}

return {
user: toPublicUser(user),
token: signAccessToken({ userId: user._id }),
};
}

export function authenticateToken(token) {
return verifyAccessToken(token);
}

export async function getMe(user) {
const currUser = await User.findById(user.userId);

if (!currUser) {
const error = new Error("User not found");
error.statusCode = 404;
throw error;
}

return toPublicUser(currUser);
}

export async function completeUser(userId, phoneNumber, address, profileUrl) {
const updates = {
phoneNumber,
address,
onBoarded: true,
};

if (profileUrl) {
updates.profileImage = profileUrl;
}

const user = await User.findByIdAndUpdate(
userId,
updates,
{
new: true,
runValidators: true,
}
);

if (!user) {
const error = new Error("User not found");
error.statusCode = 404;
throw error;
}

return toPublicUser(user);
}

export async function updateUserProfile(userId, { fullname, email, phoneNumber, profileImage }) {
const updates = {
fullname: fullname.trim(),
email: email.trim().toLowerCase(),
};

if (phoneNumber) {
updates.phoneNumber = phoneNumber;
}

if (profileImage) {
updates.profileImage = profileImage;
}

const user = await User.findByIdAndUpdate(
userId,
updates,
{
new: true,
runValidators: true,
}
);

if (!user) {
const error = new Error("User not found");
error.statusCode = 404;
throw error;
}

return toPublicUser(user);
}

function toPublicUser(user) {
return {
id: user._id,
username: user.username,
fullname: user.fullname,
email: user.email,
address: user.address,
profileImage: user.profileImage,
phoneNumber: user.phoneNumber,
isOnboarded: user.onBoarded,
createdAt: user.createdAt,
updatedAt: user.updatedAt,
};
}
