
import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import api from "./api";

// Convert a selected or drawn image into a file suitable for FormData.
async function prepareImage(image, fallbackName) {
  if (!image) {
    throw new Error(`${fallbackName} is missing.`);
  }

  const dataUri =
    typeof image === "string"
      ? image
      : image.data;

  const uri =
    typeof image === "object"
      ? image.uri
      : null;

  const name =
    image?.name || fallbackName;

  const mimeType =
    image?.mimeType ||
    (dataUri?.startsWith("data:image/png")
      ? "image/png"
      : dataUri?.startsWith("data:image/jpeg")
        ? "image/jpeg"
        : null);

  if (
    mimeType &&
    !["image/jpeg", "image/png"].includes(mimeType)
  ) {
    throw new Error(`${fallbackName} must be JPEG or PNG.`);
  }

  // WEB: FormData requires a Blob or File.
  if (Platform.OS === "web") {
    if (image?.file instanceof Blob) {
      return {
        file: image.file,
        name,
        mimeType: image.file.type || mimeType,
      };
    }

    const source = dataUri || uri;

    if (!source) {
      throw new Error(`Cannot read ${fallbackName}.`);
    }

    const response = await fetch(source);
    const blob = await response.blob();

    const actualMime = blob.type || mimeType;

    if (!["image/jpeg", "image/png"].includes(actualMime)) {
      throw new Error(`${fallbackName} must be JPEG or PNG.`);
    }

    return {
      file: blob,
      name,
      mimeType: actualMime,
    };
  }

  // ANDROID / IOS: Convert drawn base64 signature to a cached file.
  if (dataUri) {
    const match = dataUri.match(
      /^data:(image\/(?:png|jpeg));base64,(.+)$/
    );

    if (!match) {
      throw new Error(`Invalid image data for ${fallbackName}.`);
    }

    const actualMime = match[1];
    const base64 = match[2];

    const extension =
      actualMime === "image/png" ? "png" : "jpg";

    const fileName =
      `cac-${Date.now()}-${fallbackName.replace(/[^a-z0-9]/gi, "_")}.${extension}`;

    const fileUri =
      `${FileSystem.cacheDirectory}${fileName}`;

    await FileSystem.writeAsStringAsync(
      fileUri,
      base64,
      {
        encoding: FileSystem.EncodingType.Base64,
      }
    );

    return {
      file: {
        uri: fileUri,
        name: fileName,
        type: actualMime,
      },
      name: fileName,
      mimeType: actualMime,
    };
  }

  // ANDROID / IOS: Existing document-picker file.
  if (uri) {
    if (!["image/jpeg", "image/png"].includes(mimeType)) {
      throw new Error(`${fallbackName} must be JPEG or PNG.`);
    }

    return {
      file: {
        uri,
        name,
        type: mimeType,
      },
      name,
      mimeType,
    };
  }

  throw new Error(`Unable to prepare ${fallbackName}.`);
}

// Submit CAC registration.
export async function submitCacRegistration(payload) {
  if (!payload || !Array.isArray(payload.personnel)) {
    throw new Error("Invalid CAC registration information.");
  }

  if (payload.personnel.length < 1 || payload.personnel.length > 10) {
    throw new Error("CAC registration requires between 1 and 10 personnel.");
  }

  const formData = new FormData();

  // Only send fields the backend expects in details.
  const details = {
    entityType: payload.entityType,
    proposedNames: payload.proposedNames || [],
    officeAddress: payload.officeAddress,
    businessNature: payload.businessNature,
    shareCapital: payload.shareCapital ?? null,

    personnel: payload.personnel.map((person) => ({
      fullName: person.fullName,
      nin: person.nin,
      role: person.role,
    })),
  };

  formData.append("details", JSON.stringify(details));

  // Append each person's passport and signature.
  for (let index = 0; index < payload.personnel.length; index++) {
    const person = payload.personnel[index];

    const passport = await prepareImage(
      person.passport,
      `personnel-${index + 1}-passport.png`
    );

    const signature = await prepareImage(
      person.signature,
      `personnel-${index + 1}-signature.png`
    );

    const passportField = `personnel_${index}_passport`;
    const signatureField = `personnel_${index}_signature`;

    if (Platform.OS === "web") {
      formData.append(
        passportField,
        passport.file,
        passport.name
      );

      formData.append(
        signatureField,
        signature.file,
        signature.name
      );
    } else {
      formData.append(passportField, passport.file);
      formData.append(signatureField, signature.file);
    }
  }

  const response = await api.post(
    "/services/requests/cac",
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    }
  );

  return response.data;
}
