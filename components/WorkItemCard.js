
import React, { useEffect, useState } from "react";

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Linking,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

import {
  getServiceRequestDetails,
  getServiceDocumentDownloadUrl,
} from "../api/servicesApi";

const BRAND_COLOR = "#2a5fd3";

function getStatusConfig(status) {
  switch (String(status || "").trim().toLowerCase()) {
    case "submitted":
      return {
        label: "SUBMITTED",
        background: "#EFF6FF",
        text: "#2563EB",
        icon: "paper-plane-outline",
      };

    case "ongoing":
      return {
        label: "IN PROGRESS",
        background: "#FFF7ED",
        text: "#C2410C",
        icon: "time-outline",
      };

    case "completed":
      return {
        label: "COMPLETED",
        background: "#ECFDF5",
        text: "#15803D",
        icon: "checkmark-circle-outline",
      };

    case "failed":
      return {
        label: "FAILED",
        background: "#FEF2F2",
        text: "#DC2626",
        icon: "close-circle-outline",
      };

    default:
      return {
        label: String(status || "UNKNOWN").toUpperCase(),
        background: "#F1F5F9",
        text: "#475569",
        icon: "ellipse-outline",
      };
  }
}

function isCorporateService(work) {
  const service = String(
    work?.service ||
    work?.original?.service_type ||
    work?.original?.serviceType ||
    ""
  ).trim().toUpperCase();

  return ["CAC", "TIN", "SCUML"].includes(service);
}

function getRequestId(work) {
  return (
    work?.requestId ??
    work?.original?.requestId ??
    work?.original?.request_id ??
    work?.original?.id ??
    null
  );
}

function extractDocuments(result) {
  if (Array.isArray(result?.documents)) {
    return result.documents;
  }

  if (Array.isArray(result?.data?.documents)) {
    return result.data.documents;
  }

  if (Array.isArray(result?.request?.documents)) {
    return result.request.documents;
  }

  return [];
}

function safeFileName(name) {
  return String(name || "evault-document")
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
    .trim()
    .slice(0, 150);
}

export function WorkItemCard({ work }) {
  const statusConfig = getStatusConfig(work?.status);

  const [documents, setDocuments] = useState([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [documentsError, setDocumentsError] = useState("");
  const [downloadingId, setDownloadingId] = useState(null);

  const requestId = getRequestId(work);
  const isCorporate = isCorporateService(work);

  // Load documents for CAC, TIN and SCUML requests.
  // Do not depend on status mapping to display this section.
  useEffect(() => {
    let mounted = true;

    async function loadDocuments() {
      if (!isCorporate || !requestId) {
        setDocuments([]);
        setDocumentsError("");
        return;
      }

      setDocumentsLoading(true);
      setDocumentsError("");

      try {
        const result = await getServiceRequestDetails(requestId);
        const availableDocuments = extractDocuments(result);

        console.log("[WorkItemCard] Service documents:", {
          service: work?.service || work?.original?.service_type,
          requestId,
          documentCount: availableDocuments.length,
          documents: availableDocuments,
        });

        if (mounted) {
          setDocuments(availableDocuments);
        }
      } catch (error) {
        console.error(
          "[WorkItemCard] Document loading error:",
          error
        );

        if (mounted) {
          setDocumentsError(
            error?.message || "Unable to load service documents."
          );
        }
      } finally {
        if (mounted) {
          setDocumentsLoading(false);
        }
      }
    }

    loadDocuments();

    return () => {
      mounted = false;
    };
  }, [requestId, isCorporate]);

  async function handleDownload(document) {
    if (!requestId || !document?.id) {
      setDocumentsError("The document information is incomplete.");
      return;
    }

    try {
      setDownloadingId(String(document.id));
      setDocumentsError("");

      const result = await getServiceDocumentDownloadUrl(
        requestId,
        document.id
      );

      const downloadUrl = result?.downloadUrl;

      if (!downloadUrl) {
        throw new Error("Document download link is unavailable.");
      }

      if (Platform.OS === "web") {
        await Linking.openURL(downloadUrl);
        return;
      }

      const directory = FileSystem.documentDirectory;

      if (!directory) {
        throw new Error("Document storage is unavailable.");
      }

      const fileName = safeFileName(
        result?.document?.fileName ||
        document.fileName ||
        "evault-document"
      );

      const fileUri = `${directory}${Date.now()}-${fileName}`;

      const downloaded = await FileSystem.downloadAsync(
        downloadUrl,
        fileUri
      );

      if (
        downloaded.status < 200 ||
        downloaded.status >= 300
      ) {
        throw new Error("The document could not be downloaded.");
      }

      const sharingAvailable = await Sharing.isAvailableAsync();

      if (sharingAvailable) {
        await Sharing.shareAsync(downloaded.uri, {
          mimeType:
            result?.document?.mimeType ||
            document.mimeType ||
            "application/octet-stream",
          dialogTitle: "Save or share your eVault document",
        });
      } else {
        await Linking.openURL(downloaded.uri);
      }
    } catch (error) {
      console.error(
        "[WorkItemCard] Download error:",
        error
      );

      setDocumentsError(
        error?.message || "Unable to download this document."
      );
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <View style={styles.card}>
      {/* HEADER */}
      <View style={styles.headerRow}>
        <View style={styles.identityBlock}>
          <Text style={styles.serviceLabel}>
            {work?.service || work?.original?.service_type || "SERVICE"}
          </Text>

          <Text style={styles.workId} numberOfLines={1}>
            {work?.reference || work?.id || "—"}
          </Text>
        </View>

        <View
          style={[
            styles.badge,
            { backgroundColor: statusConfig.background },
          ]}
        >
          <Ionicons
            name={statusConfig.icon}
            size={14}
            color={statusConfig.text}
          />

          <Text
            style={[
              styles.badgeText,
              { color: statusConfig.text },
            ]}
          >
            {statusConfig.label}
          </Text>
        </View>
      </View>

      {/* TITLE */}
      <Text style={styles.title} numberOfLines={2}>
        {work?.title || "Service Request"}
      </Text>

      <Text style={styles.category} numberOfLines={1}>
        {work?.category || "Service Operation"}
      </Text>

      {/* PROVIDER REFERENCE */}
      {work?.providerReference ? (
        <View style={styles.referenceRow}>
          <Text style={styles.referenceLabel}>PROVIDER REF</Text>
          <Text style={styles.referenceValue} numberOfLines={1}>
            {work.providerReference}
          </Text>
        </View>
      ) : null}

      {/* CORPORATE SERVICE DOCUMENTS */}
      {isCorporate ? (
        <View style={styles.documentsSection}>
          <View style={styles.documentsHeading}>
            <Ionicons
              name="document-text-outline"
              size={17}
              color={BRAND_COLOR}
            />

            <Text style={styles.documentsTitle}>
              Service Documents
            </Text>
          </View>

          {documentsLoading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator
                size="small"
                color={BRAND_COLOR}
              />

              <Text style={styles.helperText}>
                Checking available documents...
              </Text>
            </View>
          ) : documents.length > 0 ? (
            documents.map((document) => {
              const isDownloading =
                downloadingId === String(document.id);

              return (
                <View
                  key={String(document.id)}
                  style={styles.documentRow}
                >
                  <View style={styles.documentInfo}>
                    <Ionicons
                      name="document-outline"
                      size={20}
                      color="#64748B"
                    />

                    <View style={styles.documentTextBlock}>
                      <Text
                        style={styles.documentName}
                        numberOfLines={2}
                      >
                        {document.fileName || "Service Document"}
                      </Text>

                      <Text style={styles.documentType}>
                        {String(
                          document.documentType || "DOCUMENT"
                        ).replace(/_/g, " ")}
                      </Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.downloadButton,
                      isDownloading && styles.downloadButtonDisabled,
                    ]}
                    onPress={() => handleDownload(document)}
                    disabled={!!downloadingId}
                    activeOpacity={0.75}
                  >
                    {isDownloading ? (
                      <ActivityIndicator
                        size="small"
                        color="#FFFFFF"
                      />
                    ) : (
                      <>
                        <Ionicons
                          name="download-outline"
                          size={15}
                          color="#FFFFFF"
                        />

                        <Text style={styles.downloadButtonText}>
                          Download
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              );
            })
          ) : (
            <Text style={styles.helperText}>
              {documentsError ||
                "No customer documents are available yet."}
            </Text>
          )}

          {documentsError && documents.length > 0 ? (
            <Text style={styles.errorText}>
              {documentsError}
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* FOOTER */}
      <View style={styles.footerRow}>
        <View style={styles.footerColumn}>
          <Text style={styles.label}>AMOUNT</Text>
          <Text style={styles.value}>
            {work?.amount || "—"}
          </Text>
        </View>

        <View style={[styles.footerColumn, styles.rightAlign]}>
          <Text style={styles.label}>LAST UPDATED</Text>
          <Text style={styles.value} numberOfLines={2}>
            {work?.date || "—"}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },

  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },

  identityBlock: {
    flex: 1,
    minWidth: 0,
  },

  serviceLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: BRAND_COLOR,
    letterSpacing: 0.6,
    marginBottom: 4,
  },

  workId: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },

  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 5,
    flexShrink: 0,
  },

  badgeText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.35,
  },

  title: {
    marginTop: 14,
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
    lineHeight: 21,
  },

  category: {
    marginTop: 4,
    fontSize: 12,
    color: "#64748B",
    lineHeight: 17,
  },

  referenceRow: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },

  referenceLabel: {
    fontSize: 9,
    fontWeight: "800",
    color: "#94A3B8",
    letterSpacing: 0.5,
    marginBottom: 3,
  },

  referenceValue: {
    fontSize: 11,
    fontWeight: "600",
    color: "#475569",
  },

  documentsSection: {
    marginTop: 15,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },

  documentsHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 10,
  },

  documentsTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: "#1F2937",
  },

  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingVertical: 8,
  },

  helperText: {
    fontSize: 11,
    color: "#64748B",
    lineHeight: 17,
  },

  errorText: {
    marginTop: 7,
    fontSize: 11,
    color: "#DC2626",
  },

  documentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },

  documentInfo: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },

  documentTextBlock: {
    flex: 1,
    minWidth: 0,
  },

  documentName: {
    fontSize: 11,
    fontWeight: "700",
    color: "#334155",
  },

  documentType: {
    fontSize: 9,
    color: "#94A3B8",
    marginTop: 3,
  },

  downloadButton: {
    backgroundColor: BRAND_COLOR,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    minWidth: 92,
  },

  downloadButtonDisabled: {
    opacity: 0.6,
  },

  downloadButtonText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
  },

  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },

  footerColumn: {
    flex: 1,
    minWidth: 0,
  },

  rightAlign: {
    alignItems: "flex-end",
    textAlign: "right",
  },

  label: {
    fontSize: 9,
    fontWeight: "800",
    color: "#94A3B8",
    letterSpacing: 0.5,
    marginBottom: 4,
  },

  value: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1F2937",
    textAlign: "right",
  },
});

export default WorkItemCard;
