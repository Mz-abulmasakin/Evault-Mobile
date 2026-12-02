
import React, { useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";

import { submitTinServiceRequest } from "../api/servicesApi";

const BRAND_COLOR = "#23197e";
const MAX_FILE_SIZE = 10 * 1024 * 1024;

function showFormAlert(title, message) {
  if (Platform.OS === "web") {
    window.alert(`${title}: ${message}`);
  } else {
    Alert.alert(title, message);
  }
}

export default function TinRegistration({ onClose, onSuccess }) {
  const navigation = useNavigation();

  const [step, setStep] = useState("taxpayer_select");
  const [taxpayerType, setTaxpayerType] = useState("");

  // Taxpayer information
  const [companyName, setCompanyName] = useState("");
  const [fullName, setFullName] = useState("");
  const [cacNumber, setCacNumber] = useState("");
  const [ninNumber, setNinNumber] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  // Actual selected documents
  const [cacDocument, setCacDocument] = useState(null);
  const [memartDocument, setMemartDocument] = useState(null);
  const [utilityDocument, setUtilityDocument] = useState(null);
  const [identityDocument, setIdentityDocument] = useState(null);

  // Payment and submission
  const [transactionPin, setTransactionPin] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submissionReference, setSubmissionReference] = useState("");

  const fee = taxpayerType === "corporate" ? 6500 : 2000;

  const registeredName =
    taxpayerType === "corporate" ? companyName : fullName;

  // =========================================================
  // DOCUMENT PICKER
  // =========================================================

  const pickDocument = async (setter) => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          "application/pdf",
          "image/jpeg",
          "image/png",
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled || !result.assets?.length) {
        return;
      }

      const file = result.assets[0];

      if (file.size && file.size > MAX_FILE_SIZE) {
        showFormAlert(
          "File Too Large",
          "Each document must not exceed 10 MB."
        );
        return;
      }

      setter({
        uri: file.uri,
        name: file.name || "document",
        mimeType: file.mimeType || "application/pdf",
        size: file.size || 0,
      });
    } catch (error) {
      showFormAlert(
        "Document Selection Failed",
        error?.message || "Unable to select this document."
      );
    }
  };

  const removeDocument = (setter) => {
    setter(null);
  };

  // =========================================================
  // NAVIGATION
  // =========================================================

  const handleNext = () => {
    if (step === "taxpayer_select") {
      if (!taxpayerType) {
        showFormAlert(
          "Selection Required",
          "Please select a taxpayer class."
        );
        return;
      }

      setStep("basic_info");
      return;
    }

    if (step === "basic_info") {
      if (taxpayerType === "corporate") {
        if (
          !companyName.trim() ||
          !cacNumber.trim() ||
          !email.trim() ||
          !phone.trim() ||
          !address.trim()
        ) {
          showFormAlert(
            "Missing Fields",
            "Please complete all business information fields."
          );
          return;
        }
      } else {
        if (
          !fullName.trim() ||
          !ninNumber.trim() ||
          !email.trim() ||
          !phone.trim() ||
          !address.trim()
        ) {
          showFormAlert(
            "Missing Fields",
            "Please complete all individual information fields."
          );
          return;
        }

        if (!/^\d{11}$/.test(ninNumber.trim())) {
          showFormAlert(
            "NIN Error",
            "Your NIN must contain exactly 11 digits."
          );
          return;
        }
      }

      setStep("documents");
      return;
    }

    if (step === "documents") {
      if (taxpayerType === "corporate") {
        if (!cacDocument || !memartDocument || !utilityDocument) {
          showFormAlert(
            "Missing Documents",
            "Please upload the CAC certificate, MEMART/status report and office utility bill."
          );
          return;
        }
      } else {
        if (!identityDocument || !utilityDocument) {
          showFormAlert(
            "Missing Documents",
            "Please upload your government ID/NIN slip and residential utility bill."
          );
          return;
        }
      }

      setStep("review_submit");
    }
  };

  const handleBack = () => {
    if (isSubmitted) {
      if (onClose) onClose();
      navigation.navigate("HomeScreen");
      return;
    }

    if (step === "taxpayer_select") {
      if (onClose) onClose();
      navigation.goBack();
    } else if (step === "basic_info") {
      setStep("taxpayer_select");
    } else if (step === "documents") {
      setStep("basic_info");
    } else if (step === "review_submit") {
      setStep("documents");
    }
  };

  // =========================================================
  // SUBMIT TIN APPLICATION
  // =========================================================

  const handleSubmitToAdmin = async () => {
    if (!/^\d{4}$/.test(transactionPin)) {
      showFormAlert(
        "Transaction PIN Required",
        "Enter your four-digit transaction PIN to authorize payment."
      );
      return;
    }

    let documents = [];
    let documentTypes = [];

    if (taxpayerType === "corporate") {
      documents = [
        cacDocument,
        memartDocument,
        utilityDocument,
      ];

      documentTypes = [
        "CAC_CERTIFICATE",
        "MEMART_STATUS_REPORT",
        "OFFICE_UTILITY_BILL",
      ];
    } else {
      documents = [
        identityDocument,
        utilityDocument,
      ];

      documentTypes = [
        "GOVERNMENT_ID",
        "RESIDENTIAL_UTILITY_BILL",
      ];
    }

    if (documents.some((file) => !file?.uri)) {
      showFormAlert(
        "Missing Documents",
        "Please check that all required documents have been selected."
      );
      return;
    }

    const details = {
      entityType:
        taxpayerType === "corporate"
          ? "CORPORATE"
          : "INDIVIDUAL",

      documentTypes,

      ...(taxpayerType === "corporate"
        ? {
            companyName: companyName.trim(),
            cacNumber: cacNumber.trim(),
          }
        : {
            fullName: fullName.trim(),
            nin: ninNumber.trim(),
          }),

      email: email.trim(),
      phone: phone.trim(),
      address: address.trim(),
    };

    try {
      setIsSubmitting(true);

      const result = await submitTinServiceRequest({
        details,
        transactionPin,
        documents,
      });

      setIsSubmitted(true);
      setTransactionPin("");

      const reference =
        result?.reference ||
        result?.data?.reference ||
        "";

      setSubmissionReference(reference);

      showFormAlert(
        "TIN Request Submitted",
        `Your TIN application for ${registeredName} has been submitted successfully. Payment of ₦${fee.toLocaleString()} was authorized. Our team will process your application through the Rev360 portal.`
      );

      if (onSuccess) {
        onSuccess(registeredName, result);
      }
    } catch (error) {
      showFormAlert(
        "Submission Failed",
        error?.message ||
          "Your TIN request could not be submitted. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // =========================================================
  // DOCUMENT UPLOAD ROW
  // =========================================================

  const renderUpload = (title, description, file, setter) => (
    <View style={styles.uploadRowVertical}>
      <View style={styles.uploadInfo}>
        <Text style={styles.uploadTitle}>{title}</Text>
        <Text style={styles.uploadDesc}>
          {file ? file.name : description}
        </Text>
        {file ? (
          <Text style={styles.fileSelected}>
            <Ionicons name="checkmark-circle" size={12} color="#16a34a" />
            {" "}Document selected
          </Text>
        ) : null}
      </View>

      <View style={styles.uploadActions}>
        {file ? (
          <Pressable
            style={styles.removeBtn}
            onPress={() => removeDocument(setter)}
          >
            <Ionicons name="trash-outline" size={15} color="#dc2626" />
          </Pressable>
        ) : null}

        <Pressable
          style={[
            styles.uploadBtn,
            file ? styles.uploadBtnActive : null,
          ]}
          onPress={() => pickDocument(setter)}
        >
          <Ionicons
            name={file ? "checkmark-circle" : "cloud-upload-outline"}
            size={16}
            color={file ? "#ffffff" : BRAND_COLOR}
          />
          <Text
            style={[
              styles.uploadBtnText,
              file ? styles.textWhite : null,
            ]}
          >
            {file ? "Change" : "Upload"}
          </Text>
        </Pressable>
      </View>
    </View>
  );

  // =========================================================
  // SCREEN
  // =========================================================

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
    >
      <View style={styles.header}>
        <Pressable onPress={handleBack} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#0f172a" />
        </Pressable>

        <Text style={styles.headerTitle}>
          TIN Registration Portal
        </Text>

        <Text style={styles.stepBadge}>
          {isSubmitted
            ? "SUCCESS"
            : step.toUpperCase().replace("_", " ")}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollBody}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* STEP 1: TAXPAYER CLASS */}

        {step === "taxpayer_select" && (
          <View>
            <Text style={styles.sectionTitle}>
              Select Taxpayer Class
            </Text>

            <Text style={styles.sectionSubtitle}>
              Select the tax framework that aligns with your profile.
            </Text>

            <Pressable
              style={[
                styles.optionCard,
                taxpayerType === "corporate"
                  ? styles.optionCardSelected
                  : null,
              ]}
              onPress={() => setTaxpayerType("corporate")}
            >
              <Ionicons
                name="business-outline"
                size={24}
                color={
                  taxpayerType === "corporate"
                    ? "#ffffff"
                    : BRAND_COLOR
                }
              />

              <View style={styles.optionTextContainer}>
                <Text
                  style={[
                    styles.optionTitle,
                    taxpayerType === "corporate"
                      ? styles.textWhite
                      : null,
                  ]}
                >
                  Corporate / Non-Individual
                </Text>

                <Text
                  style={[
                    styles.optionDesc,
                    taxpayerType === "corporate"
                      ? styles.textWhiteMuted
                      : null,
                  ]}
                >
                  Limited Companies, Partnerships and registered NGOs.
                </Text>

                <Text
                  style={[
                    styles.optionPrice,
                    taxpayerType === "corporate"
                      ? styles.textWhite
                      : null,
                  ]}
                >
                  ₦6,500
                </Text>
              </View>
            </Pressable>

            <Pressable
              style={[
                styles.optionCard,
                taxpayerType === "individual"
                  ? styles.optionCardSelected
                  : null,
              ]}
              onPress={() => setTaxpayerType("individual")}
            >
              <Ionicons
                name="person-outline"
                size={24}
                color={
                  taxpayerType === "individual"
                    ? "#ffffff"
                    : BRAND_COLOR
                }
              />

              <View style={styles.optionTextContainer}>
                <Text
                  style={[
                    styles.optionTitle,
                    taxpayerType === "individual"
                      ? styles.textWhite
                      : null,
                  ]}
                >
                  Individual Taxpayer
                </Text>

                <Text
                  style={[
                    styles.optionDesc,
                    taxpayerType === "individual"
                      ? styles.textWhiteMuted
                      : null,
                  ]}
                >
                  Freelancers, employed persons and private taxpayers.
                </Text>

                <Text
                  style={[
                    styles.optionPrice,
                    taxpayerType === "individual"
                      ? styles.textWhite
                      : null,
                  ]}
                >
                  ₦2,000
                </Text>
              </View>
            </Pressable>
          </View>
        )}

        {/* STEP 2: BASIC INFORMATION */}

        {step === "basic_info" && (
          <View>
            <Text style={styles.sectionTitle}>
              Taxpayer Information
            </Text>

            <Text style={styles.sectionSubtitle}>
              Enter details exactly as they appear on your official documents.
            </Text>

            {taxpayerType === "corporate" ? (
              <View>
                <Text style={styles.inputLabel}>
                  Registered Business Name
                </Text>

                <TextInput
                  style={styles.input}
                  placeholder="Business name"
                  value={companyName}
                  onChangeText={setCompanyName}
                />

                <Text style={styles.inputLabel}>
                  CAC Registration Number
                </Text>

                <TextInput
                  style={styles.input}
                  placeholder="e.g. RC 1928374 or BN 48392"
                  value={cacNumber}
                  onChangeText={setCacNumber}
                  autoCapitalize="characters"
                />
              </View>
            ) : (
              <View>
                <Text style={styles.inputLabel}>Full Name</Text>

                <TextInput
                  style={styles.input}
                  placeholder="Full name as shown on ID"
                  value={fullName}
                  onChangeText={setFullName}
                />

                <Text style={styles.inputLabel}>
                  National Identification Number (NIN)
                </Text>

                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  maxLength={11}
                  placeholder="Enter 11-digit NIN"
                  value={ninNumber}
                  onChangeText={(value) =>
                    setNinNumber(value.replace(/\D/g, ""))
                  }
                />
              </View>
            )}

            <Text style={styles.inputLabel}>
              Primary Contact Phone Number
            </Text>

            <TextInput
              style={styles.input}
              keyboardType="phone-pad"
              placeholder="+234 803 000 0000"
              value={phone}
              onChangeText={setPhone}
            />

            <Text style={styles.inputLabel}>
              Official Contact Email
            </Text>

            <TextInput
              style={styles.input}
              keyboardType="email-address"
              placeholder="name@example.com"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />

            <Text style={styles.inputLabel}>
              Physical Tax Address
            </Text>

            <TextInput
              style={[styles.input, styles.textArea]}
              multiline
              placeholder="State, LGA, street name, house information..."
              value={address}
              onChangeText={setAddress}
            />
          </View>
        )}

        {/* STEP 3: REAL DOCUMENT UPLOADS */}

        {step === "documents" && (
          <View>
            <Text style={styles.sectionTitle}>
              Required Documents
            </Text>

            <Text style={styles.sectionSubtitle}>
              Select clear PDF, JPEG or PNG documents. Maximum file size: 10 MB each.
            </Text>

            {taxpayerType === "corporate" ? (
              <View style={styles.innerFormBox}>
                <Text style={styles.formBoxTitle}>
                  Corporate Credentials
                </Text>

                {renderUpload(
                  "CAC Certificate of Incorporation",
                  "Upload CAC certificate",
                  cacDocument,
                  setCacDocument
                )}

                {renderUpload(
                  "MEMART / Status Report",
                  "Upload MEMART or status report",
                  memartDocument,
                  setMemartDocument
                )}

                {renderUpload(
                  "Office Utility Bill",
                  "Recent office utility bill",
                  utilityDocument,
                  setUtilityDocument
                )}
              </View>
            ) : (
              <View style={styles.innerFormBox}>
                <Text style={styles.formBoxTitle}>
                  Individual Identification Documents
                </Text>

                {renderUpload(
                  "NIN Slip or Government ID",
                  "NIN slip, passport or driver's licence",
                  identityDocument,
                  setIdentityDocument
                )}

                {renderUpload(
                  "Residential Utility Bill",
                  "Recent residential utility bill",
                  utilityDocument,
                  setUtilityDocument
                )}
              </View>
            )}
          </View>
        )}

        {/* STEP 4: REVIEW AND PAYMENT */}

        {step === "review_submit" && (
          <View style={styles.checkoutBox}>
            {isSubmitted ? (
              <View style={styles.successWrapper}>
                <View style={styles.successCircle}>
                  <Ionicons
                    name="checkbox"
                    size={42}
                    color="#ffffff"
                  />
                </View>

                <Text style={styles.taxTitle}>
                  TIN Request Received
                </Text>

                <Text style={styles.successHeadingText}>
                  Submission Successful
                </Text>

                <Text style={styles.tinDesc}>
                  Your request has been submitted for manual processing through the Rev360 portal. You can follow its progress through your eVault service history.
                </Text>

                {submissionReference ? (
                  <Text style={styles.referenceText}>
                    Reference: {submissionReference}
                  </Text>
                ) : null}
              </View>
            ) : (
              <View style={{ width: "100%", alignItems: "center" }}>
                <Ionicons
                  name="document-text-outline"
                  size={48}
                  color={BRAND_COLOR}
                  style={{ marginBottom: 12 }}
                />

                <Text style={styles.sectionTitle}>
                  Review TIN Application
                </Text>

                <Text style={styles.checkoutSub}>
                  Confirm your information and authorize payment.
                </Text>
              </View>
            )}

            <View style={styles.ledger}>
              <View style={styles.ledgerRow}>
                <Text style={styles.ledgerLbl}>Taxpayer Class</Text>
                <Text style={styles.ledgerValText}>
                  {taxpayerType === "corporate"
                    ? "Corporate Entity"
                    : "Individual Taxpayer"}
                </Text>
              </View>

              <View style={styles.ledgerDash} />

              <View style={styles.ledgerRow}>
                <Text style={styles.ledgerLbl}>Profile Name</Text>
                <Text style={styles.ledgerValText} numberOfLines={1}>
                  {registeredName}
                </Text>
              </View>

              <View style={styles.ledgerDash} />

              <View style={styles.ledgerRow}>
                <Text style={styles.ledgerLbl}>Validation Key</Text>
                <Text style={styles.ledgerValText}>
                  {taxpayerType === "corporate"
                    ? `CAC: ${cacNumber}`
                    : `NIN: ${ninNumber}`}
                </Text>
              </View>

              <View style={styles.ledgerDash} />

              <View style={styles.ledgerRow}>
                <Text style={styles.ledgerLbl}>Contact Email</Text>
                <Text style={styles.ledgerValText} numberOfLines={1}>
                  {email}
                </Text>
              </View>

              <View style={styles.ledgerDash} />

              <View style={styles.ledgerRow}>
                <Text style={styles.ledgerLbl}>Service Fee</Text>
                <Text style={styles.feeValue}>
                  ₦{fee.toLocaleString()}
                </Text>
              </View>
            </View>

            {!isSubmitted && (
              <>
                <View style={styles.warningBox}>
                  <Ionicons
                    name="information-circle-outline"
                    size={18}
                    color="#0369a1"
                    style={{ marginRight: 8, marginTop: 1 }}
                  />

                  <Text style={styles.warningTxt}>
                    TIN applications are processed manually by the eVault team through Rev360. Your wallet will be charged after your transaction PIN is verified.
                  </Text>
                </View>

                <View style={styles.pinContainer}>
                  <Text style={styles.inputLabel}>
                    Four-Digit Transaction PIN
                  </Text>

                  <TextInput
                    style={styles.pinInput}
                    value={transactionPin}
                    onChangeText={(value) =>
                      setTransactionPin(value.replace(/\D/g, "").slice(0, 4))
                    }
                    keyboardType="number-pad"
                    secureTextEntry
                    maxLength={4}
                    placeholder="••••"
                    textAlign="center"
                  />

                  <Text style={styles.pinHint}>
                    Enter your existing eVault transaction PIN to authorize the payment.
                  </Text>
                </View>
              </>
            )}
          </View>
        )}

        {/* ACTION BUTTONS */}

        {step !== "review_submit" ? (
          <Pressable
            style={[
              styles.primaryBtn,
              step === "taxpayer_select" && !taxpayerType
                ? { backgroundColor: "#cbd5e1" }
                : null,
            ]}
            onPress={handleNext}
            disabled={step === "taxpayer_select" && !taxpayerType}
          >
            <Text style={styles.primaryBtnTxt}>Continue</Text>
          </Pressable>
        ) : !isSubmitted ? (
          <Pressable
            style={[
              styles.primaryBtn,
              isSubmitting ? { backgroundColor: "#475569" } : null,
            ]}
            onPress={handleSubmitToAdmin}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator
                  size="small"
                  color="#ffffff"
                  style={{ marginRight: 10 }}
                />
                <Text style={styles.primaryBtnTxt}>
                  Submitting...
                </Text>
              </View>
            ) : (
              <Text style={styles.primaryBtnTxt}>
                Pay ₦{fee.toLocaleString()} & Submit
              </Text>
            )}
          </Pressable>
        ) : (
          <Pressable
            style={[
              styles.primaryBtn,
              { backgroundColor: "#0f172a" },
            ]}
            onPress={() => {
              if (onClose) onClose();
              navigation.navigate("HomeScreen");
            }}
          >
            <Text style={styles.primaryBtnTxt}>
              Return to Dashboard
            </Text>
          </Pressable>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// =========================================================
// STYLES
// =========================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "ios" ? 60 : 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  backBtn: {
    paddingRight: 8,
    paddingVertical: 4,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
    flex: 1,
    marginLeft: 8,
  },
  stepBadge: {
    backgroundColor: "#f1f5f9",
    color: BRAND_COLOR,
    fontSize: 10,
    fontWeight: "800",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  scrollBody: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: "#64748b",
    marginBottom: 20,
    lineHeight: 18,
  },
  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  optionCardSelected: {
    backgroundColor: BRAND_COLOR,
    borderColor: BRAND_COLOR,
  },
  optionTextContainer: {
    flex: 1,
    marginLeft: 14,
  },
  optionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1e293b",
    marginBottom: 2,
  },
  optionDesc: {
    fontSize: 12,
    color: "#64748b",
    lineHeight: 16,
  },
  optionPrice: {
    fontSize: 14,
    fontWeight: "900",
    color: BRAND_COLOR,
    marginTop: 7,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#475569",
    marginTop: 14,
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    height: 48,
    paddingHorizontal: 14,
    fontSize: 14,
    fontWeight: "600",
    color: "#0f172a",
  },
  textArea: {
    height: 80,
    paddingTop: 12,
    textAlignVertical: "top",
  },
  innerFormBox: {
    backgroundColor: "#f8fafc",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  formBoxTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 12,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  uploadRowVertical: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#f1f5f9",
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  uploadInfo: {
    flex: 1,
    marginRight: 8,
  },
  uploadTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1e293b",
    marginBottom: 3,
  },
  uploadDesc: {
    fontSize: 11,
    color: "#64748b",
  },
  fileSelected: {
    fontSize: 11,
    color: "#16a34a",
    marginTop: 4,
    fontWeight: "700",
  },
  uploadActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  uploadBtn: {
    flexDirection: "row",
    height: 36,
    backgroundColor: "#f0fdf4",
    borderWidth: 1,
    borderColor: "#bbf7d0",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  uploadBtnActive: {
    backgroundColor: BRAND_COLOR,
    borderColor: BRAND_COLOR,
  },
  uploadBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: BRAND_COLOR,
    marginLeft: 6,
  },
  removeBtn: {
    height: 36,
    width: 36,
    borderRadius: 8,
    backgroundColor: "#fef2f2",
    justifyContent: "center",
    alignItems: "center",
  },
  checkoutBox: {
    alignItems: "center",
    paddingTop: 10,
  },
  successWrapper: {
    alignItems: "center",
    marginBottom: 20,
  },
  successCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#22c55e",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  taxTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 4,
    textAlign: "center",
  },
  successHeadingText: {
    fontSize: 24,
    fontWeight: "900",
    color: "#22c55e",
    letterSpacing: -0.5,
    marginVertical: 4,
  },
  tinDesc: {
    fontSize: 13,
    color: "#475569",
    textAlign: "center",
    paddingHorizontal: 12,
    lineHeight: 18,
    marginTop: 6,
  },
  referenceText: {
    fontSize: 12,
    fontWeight: "700",
    color: BRAND_COLOR,
    marginTop: 12,
  },
  checkoutSub: {
    fontSize: 13,
    fontWeight: "600",
    color: "#64748b",
    marginBottom: 24,
    textAlign: "center",
  },
  ledger: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 16,
    width: "100%",
    paddingHorizontal: 16,
    paddingVertical: 4,
    marginTop: 10,
  },
  ledgerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 12,
    alignItems: "center",
  },
  ledgerLbl: {
    fontSize: 13,
    color: "#64748b",
    fontWeight: "500",
  },
  ledgerValText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0f172a",
    maxWidth: "60%",
    textAlign: "right",
  },
  feeValue: {
    fontSize: 16,
    fontWeight: "900",
    color: BRAND_COLOR,
  },
  ledgerDash: {
    height: 1,
    backgroundColor: "#e2e8f0",
  },
  warningBox: {
    flexDirection: "row",
    backgroundColor: "#f0f9ff",
    borderRadius: 12,
    padding: 12,
    marginTop: 20,
    alignItems: "flex-start",
  },
  warningTxt: {
    flex: 1,
    fontSize: 12,
    color: "#0369a1",
    fontWeight: "600",
    lineHeight: 16,
  },
  pinContainer: {
    width: "100%",
    marginTop: 12,
  },
  pinInput: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    height: 54,
    fontSize: 22,
    fontWeight: "800",
    color: "#0f172a",
    letterSpacing: 12,
  },
  pinHint: {
    fontSize: 11,
    color: "#64748b",
    marginTop: 7,
    lineHeight: 16,
  },
  primaryBtn: {
    backgroundColor: BRAND_COLOR,
    borderRadius: 14,
    height: 52,
    alignItems: "center",
    marginTop: 28,
    justifyContent: "center",
  },
  primaryBtnTxt: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  textWhite: {
    color: "#ffffff",
  },
  textWhiteMuted: {
    color: "rgba(255, 255, 255, 0.7)",
  },
});
