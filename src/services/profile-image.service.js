import { ENV } from "../config/env.js";
import cloudinary from "../lib/cloudinary.js";

const CLOUDINARY_ENV_KEYS = [
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
];

export async function uploadProfileImage(imageBuffer) {
  assertCloudinaryConfigured();

  const uploadResult = await new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      {
        folder: "nobroker/profile-images",
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
      },
      (error, result) => {
        if (error) {
          const uploadError = new Error("Profile image upload failed. Please try again.");
          uploadError.statusCode = 502;
          uploadError.cause = error;
          reject(uploadError);
          return;
        }

        if (!result?.secure_url) {
          const uploadError = new Error("Cloudinary did not return a secure profile image URL.");
          uploadError.statusCode = 502;
          reject(uploadError);
          return;
        }

        resolve(result);
      }
    ).end(imageBuffer);
  });

  return uploadResult.secure_url;
}

function assertCloudinaryConfigured() {
  const missingKeys = CLOUDINARY_ENV_KEYS.filter(key => !ENV[key]?.trim());

  if (missingKeys.length > 0) {
    const error = new Error(`Cloudinary is not configured. Set ${missingKeys.join(", ")} in the backend environment.`);
    error.statusCode = 503;
    throw error;
  }
}
