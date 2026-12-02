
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
      Object.prototype.hasOwnProperty.call(body, "success")
    ) {
      if (!body.success) {
        throw new Error(
          body.message || "The service request could not be completed."
        );
      }

      return body.data ?? body;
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

async function submitStatutoryRequest(
  endpoint,
  { details, transactionPin, documents = [] }
) {
  try {
    const formData = new FormData();

    formData.append("details", JSON.stringify(details));
    formData.append("transactionPin", String(transactionPin));

    documents.forEach((file) => {
      appendDocument(formData, file);
    });

    // Allow Axios/React Native to set the multipart boundary automatically.
    const response = await api.post(endpoint, formData);

    return unwrapResponse(response);
  } catch (error) {
    throw new Error(
      getApiError(error) ||
        error?.message ||
        "Unable to submit your service request."
    );
  }
}

export async function submitTinServiceRequest({
  details,
  transactionPin,
  documents = [],
}) {
  return submitStatutoryRequest("/services/requests/tin", {
    details,
    transactionPin,
    documents,
  });
}

export async function submitScumlServiceRequest({
  details,
  transactionPin,
  supportingDocument,
  documents,
}) {
  const selectedDocuments =
    documents || (supportingDocument ? [supportingDocument] : []);

  return submitStatutoryRequest("/services/requests/scuml", {
    details,
    transactionPin,
    documents: selectedDocuments,
  });
}
