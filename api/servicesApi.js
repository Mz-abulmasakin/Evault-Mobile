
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

function appendDocument(formData, file) {
  if (!file?.uri) {
    throw new Error("A valid document file is required.");
  }

  formData.append("documents", {
    uri: file.uri,
    name: file.name || file.fileName || `document-${Date.now()}.pdf`,
    type: file.mimeType || file.type || "application/pdf",
  });
}

async function submitStatutoryRequest(endpoint, {
  details,
  transactionPin,
  documents,
}) {
  if (!details || typeof details !== "object") {
    throw new Error("Service information is required.");
  }

  if (!/^\d{4}$/.test(String(transactionPin || ""))) {
    throw new Error("Enter your four-digit transaction PIN.");
  }

  if (!Array.isArray(documents) || documents.length === 0) {
    throw new Error("Please attach the required supporting documents.");
  }

  try {
    const formData = new FormData();

    formData.append("details", JSON.stringify(details));
    formData.append("transactionPin", String(transactionPin));

    documents.forEach((file) => {
      appendDocument(formData, file);
    });

    const response = await api.post(endpoint, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });

    return unwrapResponse(response);
  } catch (error) {
    throw getApiError(error);
  }
}

// =========================================================
// SUBMIT TIN REQUEST
// POST /api/v1/services/requests/tin
// =========================================================

export async function submitTinServiceRequest({
  details,
  transactionPin,
  documents,
}) {
  return submitStatutoryRequest("/services/requests/tin", {
    details,
    transactionPin,
    documents,
  });
}

// =========================================================
// SUBMIT SCUML REQUEST
// POST /api/v1/services/requests/scuml
// =========================================================

export async function submitScumlServiceRequest({
  details,
  transactionPin,
  supportingDocument,
  documents,
}) {
  const selectedDocuments =
    documents ||
    (supportingDocument ? [supportingDocument] : []);

  return submitStatutoryRequest("/services/requests/scuml", {
    details,
    transactionPin,
    documents: selectedDocuments,
  });
}

// =========================================================
// GET CUSTOMER SERVICE REQUESTS
// GET /api/v1/services/requests
// =========================================================

export async function getServiceRequests(params = {}) {
  try {
    const response = await api.get("/services/requests", { params });
    return unwrapResponse(response);
  } catch (error) {
    throw getApiError(error);
  }
}

// =========================================================
// GET ONE SERVICE REQUEST
// GET /api/v1/services/requests/:requestId
// =========================================================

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

// =========================================================
// GET CUSTOMER DOCUMENT DOWNLOAD LINK
// =========================================================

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
