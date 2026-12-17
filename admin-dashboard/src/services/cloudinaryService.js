/**
 * Cloudinary Image Upload Service (Admin Dashboard)
 *
 * Uses Cloudinary's unsigned upload endpoint so the Admin Dashboard never
 * stores or exposes any Cloudinary API Secret in browser code.
 * The returned HTTPS secure_url is saved directly to Firestore products.imageUrl.
 */

const CLOUDINARY_CLOUD_NAME = (
  import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || ""
).trim();

const CLOUDINARY_UPLOAD_PRESET = (
  import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || ""
).trim();

// Maximum file size allowed for product images (5 MB).
const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;

/**
 * Checks whether real Cloudinary environment variables are configured.
 */
export function isCloudinaryConfigured() {
  return Boolean(
    CLOUDINARY_CLOUD_NAME &&
      CLOUDINARY_UPLOAD_PRESET &&
      !CLOUDINARY_CLOUD_NAME.startsWith("your_") &&
      !CLOUDINARY_UPLOAD_PRESET.startsWith("your_")
  );
}

/**
 * Uploads a selected browser File object to Cloudinary using an unsigned preset.
 * Returns { secureUrl, publicId } when Cloudinary responds with a valid URL.
 */
export async function uploadProductImageToCloudinary(imageFile) {
  if (!imageFile) {
    throw new Error("Please select an image file before uploading.");
  }

  if (!isCloudinaryConfigured()) {
    throw new Error(
      "Cloudinary is not configured. Add VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET to admin-dashboard/.env."
    );
  }

  if (!imageFile.type || !imageFile.type.startsWith("image/")) {
    throw new Error("Only image files (JPG, PNG, WEBP) can be uploaded.");
  }

  if (imageFile.size > MAX_PRODUCT_IMAGE_BYTES) {
    throw new Error("Image size must be 5 MB or smaller.");
  }

  const formData = new FormData();
  formData.append("file", imageFile);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  formData.append("folder", "aquapure/products");

  const uploadUrl = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
    CLOUDINARY_CLOUD_NAME
  )}/image/upload`;

  const response = await fetch(uploadUrl, {
    method: "POST",
    body: formData,
  });

  const responseData = await response.json();

  if (!response.ok || !responseData?.secure_url) {
    const cloudinaryError =
      responseData?.error?.message ||
      "Cloudinary upload failed. Check your Cloud Name and Unsigned Upload Preset.";
    throw new Error(cloudinaryError);
  }

  return {
    secureUrl: String(responseData.secure_url),
    publicId: String(responseData.public_id || ""),
  };
}
