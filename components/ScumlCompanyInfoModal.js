
import React, { useState } from "react";

import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";

const BRAND = "#2A5FD3";

export default function ScumlCompanyInfoModal({
  visible,
  onClose,
  onSubmit,
}) {
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    companyName: "",
    cacNumber: "",
    businessAddress: "",
    businessActivity: "",
    bankName: "",
    accountName: "",
    accountNumber: "",
    directorName: "",
    directorBVN: "",
    idType: "",
  });

  const [idDocument, setIdDocument] = useState(null);

  const [showIdTypes, setShowIdTypes] = useState(false);

  const idTypes = [
    "National ID Card",
    "Voter's Card",
    "International Passport",
    "Driver's Licence",
  ];

  const updateField = (name, value) => {
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const pickDirectorID = async () => {
    try {
      const result =
        await DocumentPicker.getDocumentAsync({
          type: [
            "image/jpeg",
            "image/png",
            "application/pdf",
          ],
          copyToCacheDirectory: true,
          multiple: false,
        });

      if (result.canceled) return;

      const file = result.assets?.[0];

      if (!file) return;

      if (file.size && file.size > 5 * 1024 * 1024) {
        Alert.alert(
          "File too large",
          "Please select an ID document not larger than 5 MB."
        );
        return;
      }

      setIdDocument(file);
    } catch (error) {
      console.error("ID document picker error:", error);

      Alert.alert(
        "Document Error",
        "Unable to select the director's ID card."
      );
    }
  };

  const validateForm = () => {
    const requiredFields = [
      ["companyName", "Company name"],
      ["cacNumber", "CAC registration number"],
      ["businessAddress", "Business address"],
      ["businessActivity", "Nature of business"],
      ["bankName", "Bank name"],
      ["accountName", "Account name"],
      ["accountNumber", "Account number"],
      ["directorName", "Director's full name"],
      ["directorBVN", "Director's BVN"],
      ["idType", "Director's ID type"],
    ];

    for (const [field, label] of requiredFields) {
      if (!String(form[field] || "").trim()) {
        Alert.alert(
          "Required Information",
          `Please enter ${label.toLowerCase()}.`
        );
        return false;
      }
    }

    if (!/^\d{10}$/.test(form.accountNumber.trim())) {
      Alert.alert(
        "Invalid Account Number",
        "Please enter a valid 10-digit bank account number."
      );
      return false;
    }

    if (!/^\d{11}$/.test(form.directorBVN.trim())) {
      Alert.alert(
        "Invalid BVN",
        "The director's BVN must contain exactly 11 digits."
      );
      return false;
    }

    if (!idDocument) {
      Alert.alert(
        "Director's ID Required",
        "Please upload the director's identification document."
      );
      return false;
    }

    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    if (typeof onSubmit !== "function") {
      Alert.alert(
        "Not Connected",
        "The SCUML information form has not yet been connected to the submission service."
      );
      return;
    }

    try {
      setLoading(true);

      const payload = {
        serviceType: "SCUML",
        requestCategory: "PRELIMINARY_COMPANY_INFORMATION",
        details: {
          companyName: form.companyName.trim(),
          cacNumber: form.cacNumber.trim(),
          businessAddress: form.businessAddress.trim(),
          businessActivity: form.businessActivity.trim(),

          bankDetails: {
            bankName: form.bankName.trim(),
            accountName: form.accountName.trim(),
            accountNumber: form.accountNumber.trim(),
          },

          director: {
            fullName: form.directorName.trim(),
            bvn: form.directorBVN.trim(),
            idType: form.idType,
          },
        },
        supportingDocuments: idDocument,
      };

      await onSubmit(payload);

      Alert.alert(
        "Submitted",
        "Your preliminary company information has been submitted."
      );

      setForm({
        companyName: "",
        cacNumber: "",
        businessAddress: "",
        businessActivity: "",
        bankName: "",
        accountName: "",
        accountNumber: "",
        directorName: "",
        directorBVN: "",
        idType: "",
      });

      setIdDocument(null);
      onClose?.();
    } catch (error) {
      console.error(
        "SCUML preliminary submission error:",
        error
      );

      Alert.alert(
        "Submission Failed",
        error?.response?.data?.message ||
          error?.message ||
          "Unable to submit your information. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const renderInput = (
    label,
    field,
    placeholder,
    options = {}
  ) => (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>

      <TextInput
        style={[
          styles.input,
          options.multiline && styles.multilineInput,
        ]}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        value={form[field]}
        onChangeText={(value) =>
          updateField(field, value)
        }
        keyboardType={options.keyboardType || "default"}
        autoCapitalize={options.autoCapitalize || "sentences"}
        multiline={options.multiline || false}
        maxLength={options.maxLength}
      />
    </View>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.container}
        behavior={
          Platform.OS === "ios" ? "padding" : undefined
        }
      >
        {/* HEADER */}

        <View style={styles.header}>
          <Pressable
            onPress={onClose}
            style={styles.closeButton}
          >
            <Ionicons
              name="arrow-back"
              size={22}
              color="#111827"
            />
          </Pressable>

          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>
              SCUML Information
            </Text>

            <Text style={styles.headerSubtitle}>
              Preliminary company information
            </Text>
          </View>

          <View style={{ width: 35 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.notice}>
            <Ionicons
              name="information-circle"
              size={20}
              color={BRAND}
            />

            <Text style={styles.noticeText}>
              Provide your company, bank and director
              information for preliminary processing.
              This is not a completed SCUML registration.
            </Text>
          </View>

          {/* COMPANY DETAILS */}

          <SectionTitle
            icon="business-outline"
            title="Company Information"
          />

          {renderInput(
            "Company Name",
            "companyName",
            "Enter registered company name"
          )}

          {renderInput(
            "CAC Registration Number",
            "cacNumber",
            "Enter CAC registration number"
          )}

          {renderInput(
            "Business Address",
            "businessAddress",
            "Enter full business address",
            { multiline: true }
          )}

          {renderInput(
            "Nature of Business",
            "businessActivity",
            "Describe your business activity",
            { multiline: true }
          )}

          {/* BANK DETAILS */}

          <SectionTitle
            icon="wallet-outline"
            title="Bank Account Details"
          />

          {renderInput(
            "Bank Name",
            "bankName",
            "Enter bank name"
          )}

          {renderInput(
            "Account Name",
            "accountName",
            "Enter account holder's name"
          )}

          {renderInput(
            "Account Number",
            "accountNumber",
            "10-digit account number",
            {
              keyboardType: "number-pad",
              maxLength: 10,
            }
          )}

          {/* DIRECTOR DETAILS */}

          <SectionTitle
            icon="person-outline"
            title="Director's Information"
          />

          {renderInput(
            "Director's Full Name",
            "directorName",
            "Enter director's full name"
          )}

          {renderInput(
            "Director's BVN",
            "directorBVN",
            "Enter 11-digit BVN",
            {
              keyboardType: "number-pad",
              maxLength: 11,
            }
          )}

          {/* ID TYPE */}

          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              Director's Identification Type
            </Text>

            <Pressable
              style={styles.selectInput}
              onPress={() =>
                setShowIdTypes(!showIdTypes)
              }
            >
              <Text
                style={[
                  styles.selectText,
                  !form.idType && styles.placeholder,
                ]}
              >
                {form.idType || "Select ID type"}
              </Text>

              <Ionicons
                name={
                  showIdTypes
                    ? "chevron-up"
                    : "chevron-down"
                }
                size={18}
                color="#6B7280"
              />
            </Pressable>

            {showIdTypes && (
              <View style={styles.optionsContainer}>
                {idTypes.map((type) => (
                  <Pressable
                    key={type}
                    style={styles.option}
                    onPress={() => {
                      updateField("idType", type);
                      setShowIdTypes(false);
                    }}
                  >
                    <Text style={styles.optionText}>
                      {type}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          {/* UPLOAD ID */}

          <View style={styles.inputGroup}>
            <Text style={styles.label}>
              Upload Director's ID Card
            </Text>

            <Pressable
              style={styles.uploadBox}
              onPress={pickDirectorID}
            >
              <Ionicons
                name="cloud-upload-outline"
                size={28}
                color={BRAND}
              />

              <Text style={styles.uploadTitle}>
                {idDocument
                  ? idDocument.name
                  : "Select ID document"}
              </Text>

              <Text style={styles.uploadSubtitle}>
                JPG, PNG or PDF · Maximum 5 MB
              </Text>
            </Pressable>

            {idDocument && (
              <Pressable
                style={styles.removeFile}
                onPress={() => setIdDocument(null)}
              >
                <Ionicons
                  name="trash-outline"
                  size={15}
                  color="#DC2626"
                />

                <Text style={styles.removeFileText}>
                  Remove selected document
                </Text>
              </Pressable>
            )}
          </View>

          {/* SECURITY NOTICE */}

          <View style={styles.securityNotice}>
            <Ionicons
              name="lock-closed-outline"
              size={17}
              color="#15803D"
            />

            <Text style={styles.securityText}>
              Your BVN and identity documents must be
              transmitted securely and accessible only
              to authorised personnel.
            </Text>
          </View>

          {/* SUBMIT */}

          <Pressable
            style={[
              styles.submitButton,
              loading && styles.disabledButton,
            ]}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Text style={styles.submitText}>
                  Submit Company Information
                </Text>

                <Ionicons
                  name="arrow-forward"
                  size={18}
                  color="#FFFFFF"
                />
              </>
            )}
          </Pressable>

          <Text style={styles.footerText}>
            eVault · More than banking
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// =========================================================
// SECTION TITLE
// =========================================================

function SectionTitle({ icon, title }) {
  return (
    <View style={styles.sectionTitle}>
      <Ionicons
        name={icon}
        size={19}
        color={BRAND}
      />

      <Text style={styles.sectionTitleText}>
        {title}
      </Text>
    </View>
  );
}

// =========================================================
// STYLES
// =========================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F9FC",
  },

  header: {
    minHeight: 65,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },

  closeButton: {
    width: 35,
    height: 35,
    alignItems: "center",
    justifyContent: "center",
  },

  headerText: {
    flex: 1,
    marginLeft: 10,
  },

  headerTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
  },

  headerSubtitle: {
    fontSize: 11,
    color: "#6B7280",
    marginTop: 2,
  },

  scrollContent: {
    padding: 16,
    paddingBottom: 35,
  },

  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#EEF4FF",
    padding: 12,
    borderRadius: 10,
    marginBottom: 20,
    gap: 9,
  },

  noticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: "#334155",
  },

  sectionTitle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginTop: 12,
    marginBottom: 14,
    paddingBottom: 9,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },

  sectionTitleText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#111827",
  },

  inputGroup: {
    marginBottom: 14,
  },

  label: {
    fontSize: 12,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 7,
  },

  input: {
    minHeight: 47,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCE2EA",
    borderRadius: 9,
    paddingHorizontal: 13,
    fontSize: 13,
    color: "#111827",
  },

  multilineInput: {
    minHeight: 75,
    paddingTop: 12,
    textAlignVertical: "top",
  },

  selectInput: {
    minHeight: 47,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCE2EA",
    borderRadius: 9,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  selectText: {
    fontSize: 13,
    color: "#111827",
  },

  placeholder: {
    color: "#9CA3AF",
  },

  optionsContainer: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCE2EA",
    borderRadius: 9,
    marginTop: 5,
    overflow: "hidden",
  },

  option: {
    paddingHorizontal: 13,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F2F5",
  },

  optionText: {
    fontSize: 13,
    color: "#374151",
  },

  uploadBox: {
    minHeight: 115,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#B9CCF3",
    borderStyle: "dashed",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
  },

  uploadTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1F2937",
    marginTop: 7,
    textAlign: "center",
  },

  uploadSubtitle: {
    fontSize: 10,
    color: "#6B7280",
    marginTop: 5,
  },

  removeFile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-end",
    marginTop: 8,
  },

  removeFileText: {
    fontSize: 11,
    color: "#DC2626",
    fontWeight: "600",
  },

  securityNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#F0FDF4",
    padding: 11,
    borderRadius: 9,
    marginTop: 8,
    marginBottom: 20,
  },

  securityText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 17,
    color: "#166534",
  },

  submitButton: {
    minHeight: 50,
    backgroundColor: BRAND,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  disabledButton: {
    opacity: 0.65,
  },

  submitText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },

  footerText: {
    fontSize: 10,
    color: "#9CA3AF",
    textAlign: "center",
    marginTop: 18,
  },
});
