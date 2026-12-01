
import api from "../services/api";
import { getApiError } from "./identityApi";

function unwrapResponse(response) {
  if (
    response &&
    typeof response === "object" &&
    Object.prototype.hasOwnProperty.call(response, "data")
  ) {
    const body = response.data;

    if (
      body &&
      typeof body === "object" &&
      Object.prototype.hasOwnProperty.call(body, "data")
    ) {
      return body.data;
    }

    return body;
  }

  return response;
}

// GET /api/v1/services/requests
export async function getServiceRequests(params = {}) {
  try {
    const response = await api.get("/services/requests", { params });
    return unwrapResponse(response);
  } catch (error) {
    throw getApiError(error);
  }
}

// GET /api/v1/services/requests/:requestId
export async function getServiceRequestDetails(requestId) {
  if (!requestId) {
    throw new Error("Service request ID is required.");
  }

  try {
    const response = await api.get(
      `/services/requests/${encodeURIComponent(requestId)}`
    );

    return unwrapResponse(response);
  } catch (error) {
    throw getApiError(error);
  }
}

// GET /api/v1/services/requests/:requestId/documents/:documentId/download
export async function getServiceDocumentDownloadUrl(
  requestId,
  documentId
) {
  if (!requestId || !documentId) {
    throw new Error("Request ID and document ID are required.");
  }

  try {
    const response = await api.get(
      `/services/requests/${encodeURIComponent(requestId)}/documents/${encodeURIComponent(documentId)}/download`
    );

    const result = unwrapResponse(response);

    if (!result?.downloadUrl) {
      throw new Error("Document download link is unavailable.");
    }

    return result;
  } catch (error) {
    throw getApiError(error);
  }
}
