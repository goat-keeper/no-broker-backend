import {
  authenticateUser,
  registerUser,
  getMe,
  completeUser,
  updateUserProfile,
} from "../services/auth.service.js";
import { uploadProfileImage } from "../services/profile-image.service.js";
import { ENV } from "../config/env.js";

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: ENV.NODE_ENV === "production",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

export async function signup(req, res) {
  const { username, fullname, email, password } = req.body;
  const result = await registerUser({ username, fullname, email, password });

  res.cookie("accessToken", result.token, cookieOptions);
  return res.status(201).json({ user: result.user });
}

export async function login(req, res) {
  const { email, password } = req.body;
  
  const result = await authenticateUser(email, password);

  res.cookie("accessToken", result.token, cookieOptions);
  return res.status(200).json({ user: result.user });
}

export function logout(req, res) {
  res.clearCookie("accessToken", cookieOptions);
  return res.status(204).send();
}
export async function completeProfile(req, res) {
  const { phone, address } = req.body;
  const id = req.user.userId;

  if (
    typeof phone !== "string" ||
    typeof address !== "string" ||
    !phone.trim() ||
    !address.trim()
  ) {
    return res.status(400).json({
      message: "All fields are required"
    });
  }

  const phoneNumber = phone.replace(/\D/g, "");
  if (phoneNumber.length !== 10) {
    return res.status(400).json({
      message: "Phone number must contain 10 digits"
    });
  }

  const profileUrl = req.file
    ? await uploadProfileImage(req.file.buffer)
    : undefined;

  const completeResponse = await completeUser(
    id,
    phoneNumber,
    address.trim(),
    profileUrl
  );

  return res.status(200).json({
    user: completeResponse
  });
}

export async function updateProfile(req, res) {
  const { fullname, email, phoneNumber } = req.body;

  if (
    typeof fullname !== "string" ||
    !fullname.trim() ||
    fullname.trim().length > 100 ||
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    return res.status(400).json({
      message: "Enter a valid full name and email address.",
    });
  }

  let normalizedPhoneNumber;
  if (phoneNumber !== undefined) {
    if (typeof phoneNumber !== "string") {
      return res.status(400).json({ message: "Phone number must be a string." });
    }

    normalizedPhoneNumber = phoneNumber.replace(/\D/g, "");
    if (phoneNumber.trim() && normalizedPhoneNumber.length !== 10) {
      return res.status(400).json({ message: "Phone number must contain 10 digits." });
    }
  }

  const profileImage = req.file
    ? await uploadProfileImage(req.file.buffer)
    : undefined;

  const user = await updateUserProfile(req.user.userId, {
    fullname,
    email,
    phoneNumber: normalizedPhoneNumber,
    profileImage,
  });

  return res.status(200).json({ user });
}

export async function getCurrentUser(req,res) {
  const user = req.user;
  const currUser = await  getMe(user)
  return res.status(200).json({user:currUser})
}