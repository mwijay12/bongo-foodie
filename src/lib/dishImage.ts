/** Dish photo shapes accepted by the web client and Firestore rules. */
export const DATA_DISH_IMAGE_MAX = 900000;
export const UPLOAD_DISH_IMAGE_MAX = 2800000;
export const REMOTE_DISH_IMAGE_MAX = 500;
export const CLOUDINARY_DISH_IMAGE =
  /^https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]+\/image\/upload\/[A-Za-z0-9_./?=&%:-]+$/;

export const isDataDishImage = (v: unknown): v is string =>
  typeof v === "string" && v.startsWith("data:image/") && v.length <= DATA_DISH_IMAGE_MAX;

/** A freshly compressed data URL that must be sent to `/api/upload` before saving. */
export const isUploadableDishImage = (v: unknown): v is string =>
  typeof v === "string" && v.startsWith("data:image/") && v.length <= UPLOAD_DISH_IMAGE_MAX;

export const isRemoteDishImage = (v: unknown): v is string =>
  typeof v === "string" && v.length <= REMOTE_DISH_IMAGE_MAX && CLOUDINARY_DISH_IMAGE.test(v);

/** A photo read from the cloud: old data URLs still render, new Cloudinary URLs are preferred. */
export const isStoredDishImage = (v: unknown): v is string => isDataDishImage(v) || isRemoteDishImage(v);
