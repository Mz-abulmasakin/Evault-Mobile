
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import SignatureCanvas from 'react-native-signature-canvas';
import api from '../services/api';

const BRAND = '#2a5fd3';

const createPerson = (role = '') => ({
  id: `${Date.now()}-${Math.random()}`,
  fullName: '',
  nin: '',
  role,
  passport: null,
  signature: null,
});

function notify(title, message) {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
}

export default function CacRegistrationForm({
  visible,
  onClose,
  onSubmit,
}) {
  const [step, setStep] = useState('entity_select');
  const [entityType, setEntityType] = useState('');

  const [name1, setName1] = useState('');
  const [name2, setName2] = useState('');
  const [name3, setName3] = useState('');
  const [officeAddress, setOfficeAddress] = useState('');
  const [businessNature, setBusinessNature] = useState('');
  const [shareCapital, setShareCapital] = useState('1000000');

  const [personnel, setPersonnel] = useState([]);
  const [signaturePersonId, setSignaturePersonId] = useState(null);
  const [signatureVisible, setSignatureVisible] = useState(false);

  const [pinVisible, setPinVisible] = useState(false);
  const [transactionPin, setTransactionPin] = useState('');
  const [pendingPayload, setPendingPayload] = useState(null);

  const [verifyingPin, setVerifyingPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isLTD = entityType === 'ltd';

  const personnelTitle =
    entityType === 'business'
      ? 'Proprietors and Partners'
      : entityType === 'ltd'
        ? 'Directors and Shareholders'
        : 'Board of Trustees';

  const fee =
    entityType === 'business' ? 29000 :
    entityType === 'ltd' ? 40000 :
    entityType === 'ngo' ? 95000 : 0;

  const chooseEntity = (type) => {
    setEntityType(type);

    if (type === 'business') {
      setPersonnel([createPerson('Proprietor')]);
    } else if (type === 'ltd') {
      setPersonnel([
        createPerson('Director'),
        createPerson('Director'),
      ]);
    } else {
      setPersonnel([
        createPerson('Trustee'),
        createPerson('Trustee'),
      ]);
    }
  };

  const updatePerson = (id, field, value) => {
    setPersonnel((current) =>
      current.map((person) =>
        person.id === id ? { ...person, [field]: value } : person
      )
    );
  };

  const addPerson = () => {
    if (personnel.length >= 10) {
      notify('Limit reached', 'You can add up to 10 personnel.');
      return;
    }

    const defaultRole =
      entityType === 'business' ? 'Partner' :
      entityType === 'ltd' ? 'Director' : 'Trustee';

    setPersonnel((current) => [
      ...current,
      createPerson(defaultRole),
    ]);
  };

  const removePerson = (id) => {
    if (personnel.length <= (isLTD ? 2 : 1)) {
      notify(
        'Minimum personnel',
        isLTD
          ? 'An LTD application must retain at least two personnel in this form.'
          : 'At least one personnel record is required.'
      );
      return;
    }

    setPersonnel((current) =>
      current.filter((person) => person.id !== id)
    );
  };

  const pickImage = async (personId, field) => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['image/jpeg', 'image/png', 'image/webp'],
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled || !result.assets?.length) return;

      const file = result.assets[0];

      updatePerson(personId, field, {
        uri: file.uri,
        name: file.name || `${field}.jpg`,
        mimeType: file.mimeType || 'image/jpeg',
        size: file.size || null,
      });
    } catch (error) {
      notify('Upload error', error.message || 'Could not select the image.');
    }
  };

  const openSignaturePad = (personId) => {
    setSignaturePersonId(personId);
    setSignatureVisible(true);
  };

  const saveDrawnSignature = (signatureData) => {
    if (!signatureData || !signaturePersonId) {
      notify('Signature missing', 'Please draw your signature first.');
      return;
    }

    updatePerson(signaturePersonId, 'signature', {
      type: 'drawn',
      data: signatureData,
      name: 'drawn-signature.png',
      mimeType: 'image/png',
    });

    setSignatureVisible(false);
    setSignaturePersonId(null);
  };

  const validateBasicInfo = () => {
    if (!name1.trim() || !name2.trim()) {
      notify('Missing information', 'Enter both proposed names.');
      return false;
    }

    if (entityType === 'ngo' && !name3.trim()) {
      notify('Missing information', 'Enter the third proposed name.');
      return false;
    }

    if (!officeAddress.trim() || !businessNature.trim()) {
      notify(
        'Missing information',
        'Enter the registered address and nature of business.'
      );
      return false;
    }

    if (
      isLTD &&
      (!Number.isFinite(Number(shareCapital)) ||
        Number(shareCapital) < 1000000)
    ) {
      notify(
        'Share capital',
        'Enter a valid share capital of at least ₦1,000,000.'
      );
      return false;
    }

    return true;
  };

  const validatePersonnel = () => {
    if (isLTD && personnel.length < 2) {
      notify('Personnel required', 'Add at least two directors.');
      return false;
    }

    if (!personnel.length) {
      notify('Personnel required', 'Add at least one person.');
      return false;
    }

    for (let index = 0; index < personnel.length; index += 1) {
      const person = personnel[index];

      if (!person.fullName.trim()) {
        notify(
          'Missing name',
          `Enter the full legal name for personnel ${index + 1}.`
        );
        return false;
      }

      if (!/^\d{11}$/.test(person.nin)) {
        notify(
          'Invalid NIN',
          `Personnel ${index + 1} must have an 11-digit NIN.`
        );
        return false;
      }

      if (!person.role.trim()) {
        notify('Missing role', `Enter the role for personnel ${index + 1}.`);
        return false;
      }

      if (!person.passport) {
        notify(
          'Passport required',
          `Upload a passport photograph for personnel ${index + 1}.`
        );
        return false;
      }

      if (!person.signature) {
        notify(
          'Signature required',
          `Add or upload a signature for personnel ${index + 1}.`
        );
        return false;
      }
    }

    return true;
  };

  const handleNext = () => {
    if (step === 'entity_select') {
      if (!entityType) {
        notify('Selection required', 'Select a registration type.');
        return;
      }

      setStep('basic_info');
      return;
    }

    if (step === 'basic_info') {
      if (validateBasicInfo()) setStep('personnel');
      return;
    }

    if (step === 'personnel') {
      if (validatePersonnel()) setStep('checkout');
    }
  };

  const handleBack = () => {
    if (pinVisible) {
      setPinVisible(false);
      setTransactionPin('');
      setPendingPayload(null);
      return;
    }

    if (signatureVisible) {
      setSignatureVisible(false);
      return;
    }

    if (step === 'checkout') setStep('personnel');
    else if (step === 'personnel') setStep('basic_info');
    else if (step === 'basic_info') setStep('entity_select');
    else if (onClose) onClose();
  };

  // Build the CAC application and request PIN verification first.
  const handleSubmit = () => {
    if (submitting || verifyingPin) return;

    if (typeof onSubmit !== 'function') {
      notify(
        'Submission not connected',
        'The CAC form is ready, but its parent screen must provide an onSubmit function.'
      );
      return;
    }

    const payload = {
      serviceType: 'CAC',
      entityType,
      proposedNames: [name1.trim(), name2.trim(), name3.trim()].filter(Boolean),
      officeAddress: officeAddress.trim(),
      businessNature: businessNature.trim(),
      shareCapital: isLTD ? Number(shareCapital) : null,
      personnel: personnel.map((person) => ({
        fullName: person.fullName.trim(),
        nin: person.nin,
        role: person.role.trim(),
        passport: person.passport,
        signature: person.signature,
      })),
      estimatedFee: fee,
    };

    setPendingPayload(payload);
    setTransactionPin('');
    setPinVisible(true);
  };

  // Verify the existing eVault transaction PIN.
  // Only submit the CAC application after successful verification.
  const handleConfirmPin = async () => {
    if (verifyingPin || submitting) return;

    if (!/^\d{4}$/.test(transactionPin)) {
      notify('Invalid PIN', 'Enter your four-digit transaction PIN.');
      return;
    }

    if (!pendingPayload) {
      notify(
        'Application unavailable',
        'Please close this prompt and try submitting your application again.'
      );
      setPinVisible(false);
      return;
    }

    try {
      setVerifyingPin(true);

      const verification = await api.post('/profile/verify-pin', {
        pin: transactionPin,
      });

      if (verification?.data?.success !== true) {
        throw new Error(
          verification?.data?.message || 'Transaction PIN verification failed.'
        );
      }

      setPinVisible(false);
      setSubmitting(true);

      await onSubmit(pendingPayload);

      setPendingPayload(null);
      setTransactionPin('');

      notify(
        'Application submitted',
        'Your CAC application has been sent successfully.'
      );

      if (onClose) onClose();
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        error?.message ||
        'Your request could not be completed. Please try again.';

      notify('CAC submission failed', message);
    } finally {
      setVerifyingPin(false);
      setSubmitting(false);
    }
  };

  const cancelPin = () => {
    if (verifyingPin || submitting) return;

    setPinVisible(false);
    setTransactionPin('');
    setPendingPayload(null);
  };

  const renderUpload = (person, field, label) => {
    const file = person[field];

    return (
      <View style={styles.uploadSection}>
        <Text style={styles.label}>{label}</Text>

        {file?.uri ? (
          <View style={styles.filePreview}>
            <Image source={{ uri: file.uri }} style={styles.previewImage} />

            <View style={{ flex: 1 }}>
              <Text style={styles.fileName} numberOfLines={1}>
                {file.name}
              </Text>
              <Text style={styles.fileReady}>Image selected</Text>
            </View>

            <Pressable
              onPress={() => updatePerson(person.id, field, null)}
              hitSlop={8}
            >
              <Ionicons name="close-circle" size={23} color="#dc2626" />
            </Pressable>
          </View>
        ) : (
          <Pressable
            style={styles.uploadButton}
            onPress={() => pickImage(person.id, field)}
          >
            <Ionicons name="cloud-upload-outline" size={19} color={BRAND} />
            <Text style={styles.uploadText}>Choose image</Text>
          </Pressable>
        )}
      </View>
    );
  };

  return (
    <Modal
      visible={!!visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Pressable onPress={handleBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={22} color="#0f172a" />
          </Pressable>

          <Text style={styles.headerTitle}>CAC Registration</Text>

          <Text style={styles.stepBadge}>
            {step.replace('_', ' ').toUpperCase()}
          </Text>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {step === 'entity_select' && (
            <View>
              <Text style={styles.heading}>Select registration type</Text>
              <Text style={styles.subtitle}>
                Choose the type of organisation you want to register.
              </Text>

              {[
                {
                  id: 'business',
                  title: 'Business Name',
                  description: 'Sole proprietorships and partnerships.',
                  price: '₦29,000',
                  icon: 'briefcase-outline',
                },
                {
                  id: 'ltd',
                  title: 'Limited Liability Company',
                  description: 'Private or public company registration.',
                  price: '₦40,000',
                  icon: 'business-outline',
                },
                {
                  id: 'ngo',
                  title: 'NGO / Incorporated Trustees',
                  description: 'Foundations and non-profit organisations.',
                  price: '₦95,000',
                  icon: 'people-outline',
                },
              ].map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => chooseEntity(item.id)}
                  style={[
                    styles.optionCard,
                    entityType === item.id && styles.optionSelected,
                  ]}
                >
                  <Ionicons
                    name={item.icon}
                    size={25}
                    color={entityType === item.id ? '#fff' : BRAND}
                  />

                  <View style={styles.optionText}>
                    <Text
                      style={[
                        styles.optionTitle,
                        entityType === item.id && styles.whiteText,
                      ]}
                    >
                      {item.title}
                    </Text>

                    <Text
                      style={[
                        styles.optionDescription,
                        entityType === item.id && styles.whiteMuted,
                      ]}
                    >
                      {item.description}
                    </Text>

                    <Text
                      style={[
                        styles.optionPrice,
                        entityType === item.id && styles.whiteText,
                      ]}
                    >
                      {item.price}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          )}

          {step === 'basic_info' && (
            <View>
              <Text style={styles.heading}>Business information</Text>

              <Text style={styles.label}>Proposed name 1</Text>
              <TextInput
                style={styles.input}
                value={name1}
                onChangeText={setName1}
                placeholder="First proposed name"
              />

              <Text style={styles.label}>Proposed name 2</Text>
              <TextInput
                style={styles.input}
                value={name2}
                onChangeText={setName2}
                placeholder="Second proposed name"
              />

              {entityType === 'ngo' && (
                <>
                  <Text style={styles.label}>Proposed name 3</Text>
                  <TextInput
                    style={styles.input}
                    value={name3}
                    onChangeText={setName3}
                    placeholder="Third proposed name"
                  />
                </>
              )}

              <Text style={styles.label}>Registered office address</Text>
              <TextInput
                style={[styles.input, styles.multiline]}
                value={officeAddress}
                onChangeText={setOfficeAddress}
                placeholder="House number, street, city, state"
                multiline
              />

              <Text style={styles.label}>
                {entityType === 'ngo'
                  ? 'Aims and objectives'
                  : 'Nature of business'}
              </Text>
              <TextInput
                style={[styles.input, styles.multiline]}
                value={businessNature}
                onChangeText={setBusinessNature}
                placeholder="Describe the organisation's activities"
                multiline
              />

              {isLTD && (
                <>
                  <Text style={styles.label}>Share capital (₦)</Text>
                  <TextInput
                    style={styles.input}
                    value={shareCapital}
                    onChangeText={setShareCapital}
                    keyboardType="numeric"
                    placeholder="1000000"
                  />
                </>
              )}
            </View>
          )}

          {step === 'personnel' && (
            <View>
              <Text style={styles.heading}>{personnelTitle}</Text>
              <Text style={styles.subtitle}>
                Add the personal details, passport photograph and signature of
                each person.
              </Text>

              {personnel.map((person, index) => (
                <View key={person.id} style={styles.personCard}>
                  <View style={styles.personHeader}>
                    <Text style={styles.personTitle}>
                      {person.role || 'Personnel'} {index + 1}
                    </Text>

                    <Pressable onPress={() => removePerson(person.id)}>
                      <Ionicons name="trash-outline" size={21} color="#dc2626" />
                    </Pressable>
                  </View>

                  <Text style={styles.label}>Full legal name</Text>
                  <TextInput
                    style={styles.input}
                    value={person.fullName}
                    onChangeText={(value) =>
                      updatePerson(person.id, 'fullName', value)
                    }
                    placeholder="Name as shown on NIN"
                  />

                  <Text style={styles.label}>NIN (11 digits)</Text>
                  <TextInput
                    style={styles.input}
                    value={person.nin}
                    onChangeText={(value) =>
                      updatePerson(
                        person.id,
                        'nin',
                        value.replace(/\D/g, '').slice(0, 11)
                      )
                    }
                    keyboardType="numeric"
                    maxLength={11}
                    placeholder="Enter NIN"
                  />

                  <Text style={styles.label}>Role / position</Text>
                  <TextInput
                    style={styles.input}
                    value={person.role}
                    onChangeText={(value) =>
                      updatePerson(person.id, 'role', value)
                    }
                    placeholder="Director, Partner, Trustee..."
                  />

                  {renderUpload(person, 'passport', 'Passport photograph')}

                  <Text style={styles.label}>Signature</Text>

                  {person.signature?.type === 'drawn' ? (
                    <View style={styles.signaturePreview}>
                      <Image
                        source={{ uri: person.signature.data }}
                        style={styles.signatureImage}
                        resizeMode="contain"
                      />
                      <Pressable onPress={() => openSignaturePad(person.id)}>
                        <Text style={styles.changeText}>Redraw signature</Text>
                      </Pressable>
                    </View>
                  ) : person.signature?.uri ? (
                    <View style={styles.filePreview}>
                      <Image
                        source={{ uri: person.signature.uri }}
                        style={styles.signatureThumbnail}
                        resizeMode="contain"
                      />

                      <View style={{ flex: 1 }}>
                        <Text style={styles.fileName}>Signature uploaded</Text>
                        <Text style={styles.fileReady}>Image selected</Text>
                      </View>

                      <Pressable
                        onPress={() =>
                          updatePerson(person.id, 'signature', null)
                        }
                      >
                        <Ionicons
                          name="close-circle"
                          size={23}
                          color="#dc2626"
                        />
                      </Pressable>
                    </View>
                  ) : (
                    <View style={styles.signatureChoices}>
                      <Pressable
                        style={styles.signatureButton}
                        onPress={() => openSignaturePad(person.id)}
                      >
                        <Ionicons name="create-outline" size={18} color={BRAND} />
                        <Text style={styles.uploadText}>Sign on screen</Text>
                      </Pressable>

                      <Pressable
                        style={styles.signatureButton}
                        onPress={() => pickImage(person.id, 'signature')}
                      >
                        <Ionicons
                          name="cloud-upload-outline"
                          size={18}
                          color={BRAND}
                        />
                        <Text style={styles.uploadText}>Upload signature</Text>
                      </Pressable>
                    </View>
                  )}

                  {(person.signature?.type === 'drawn' ||
                    person.signature?.uri) && (
                    <Pressable
                      style={styles.changeSignature}
                      onPress={() =>
                        updatePerson(person.id, 'signature', null)
                      }
                    >
                      <Text style={styles.changeText}>Remove signature</Text>
                    </Pressable>
                  )}
                </View>
              ))}

              <Pressable style={styles.addButton} onPress={addPerson}>
                <Ionicons name="add-circle-outline" size={20} color={BRAND} />
                <Text style={styles.addButtonText}>Add another person</Text>
              </Pressable>
            </View>
          )}

          {step === 'checkout' && (
            <View>
              <Text style={styles.heading}>Review your application</Text>
              <Text style={styles.subtitle}>
                Check the details before sending your application.
              </Text>

              <View style={styles.reviewCard}>
                <ReviewRow
                  label="Registration type"
                  value={
                    entityType === 'ltd'
                      ? 'Limited Liability Company'
                      : entityType === 'ngo'
                        ? 'NGO / Incorporated Trustees'
                        : 'Business Name'
                  }
                />

                <ReviewRow label="Proposed name 1" value={name1} />
                <ReviewRow label="Proposed name 2" value={name2} />

                {name3 ? (
                  <ReviewRow label="Proposed name 3" value={name3} />
                ) : null}

                <ReviewRow
                  label="Personnel"
                  value={`${personnel.length} person(s)`}
                />

                <ReviewRow
                  label="Estimated service fee"
                  value={`₦${fee.toLocaleString('en-NG')}`}
                />
              </View>

              <View style={styles.notice}>
                <Ionicons
                  name="information-circle-outline"
                  size={20}
                  color={BRAND}
                />
                <Text style={styles.noticeText}>
                  You will be asked to confirm your transaction PIN before
                  your CAC application is submitted.
                </Text>
              </View>
            </View>
          )}

          <Pressable
            style={[
              styles.primaryButton,
              (submitting || verifyingPin) && { opacity: 0.6 },
            ]}
            onPress={step === 'checkout' ? handleSubmit : handleNext}
            disabled={submitting || verifyingPin}
          >
            {submitting || verifyingPin ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryButtonText}>
                {step === 'checkout' ? 'Submit CAC Application' : 'Continue'}
              </Text>
            )}
          </Pressable>
        </ScrollView>

        {/* TRANSACTION PIN MODAL */}
        <Modal
          visible={pinVisible}
          transparent
          animationType="fade"
          onRequestClose={cancelPin}
        >
          <View style={styles.pinOverlay}>
            <View style={styles.pinCard}>
              <View style={styles.pinIcon}>
                <Ionicons name="lock-closed" size={27} color={BRAND} />
              </View>

              <Text style={styles.pinTitle}>Confirm Transaction PIN</Text>

              <Text style={styles.pinDescription}>
                Enter your four-digit eVault transaction PIN to authorise
                submission of this CAC application.
              </Text>

              <TextInput
                style={styles.pinInput}
                value={transactionPin}
                onChangeText={(value) =>
                  setTransactionPin(value.replace(/\D/g, '').slice(0, 4))
                }
                keyboardType="number-pad"
                secureTextEntry
                maxLength={4}
                placeholder="••••"
                placeholderTextColor="#94a3b8"
                textAlign="center"
                editable={!verifyingPin && !submitting}
                autoFocus={Platform.OS === 'web'}
              />

              <Pressable
                style={[
                  styles.pinConfirmButton,
                  (verifyingPin || submitting) && { opacity: 0.6 },
                ]}
                onPress={handleConfirmPin}
                disabled={verifyingPin || submitting}
              >
                {verifyingPin || submitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.pinConfirmText}>
                    Verify PIN and Submit
                  </Text>
                )}
              </Pressable>

              <Pressable
                style={styles.pinCancelButton}
                onPress={cancelPin}
                disabled={verifyingPin || submitting}
              >
                <Text style={styles.pinCancelText}>Cancel</Text>
              </Pressable>
            </View>
          </View>
        </Modal>

        {/* SIGNATURE MODAL */}
        <Modal
          visible={signatureVisible}
          animationType="slide"
          onRequestClose={() => setSignatureVisible(false)}
        >
          <View style={styles.signatureModal}>
            <View style={styles.signatureModalHeader}>
              <Pressable onPress={() => setSignatureVisible(false)}>
                <Ionicons name="close" size={26} color="#0f172a" />
              </Pressable>

              <Text style={styles.signatureModalTitle}>
                Draw your signature
              </Text>

              <View style={{ width: 26 }} />
            </View>

            <Text style={styles.signatureInstruction}>
              Sign inside the white area below.
            </Text>

            <View style={styles.signaturePad}>
              <SignatureCanvas
                onOK={saveDrawnSignature}
                onEmpty={() =>
                  notify('Empty signature', 'Please draw your signature.')
                }
                descriptionText=""
                clearText="Clear"
                confirmText="Save signature"
                autoClear={false}
                imageType="image/png"
                webStyle={`
                  .m-signature-pad { box-shadow: none; border: none; }
                  .m-signature-pad--body { border: none; }
                  .m-signature-pad--footer { display: flex; }
                  .button { background-color: ${BRAND}; color: white; }
                `}
              />
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function ReviewRow({ label, value }) {
  return (
    <View style={styles.reviewRow}>
      <Text style={styles.reviewLabel}>{label}</Text>
      <Text style={styles.reviewValue}>{value || 'Not provided'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: Platform.OS === 'ios' ? 55 : 18,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderColor: '#e2e8f0',
  },

  backButton: { padding: 5, marginRight: 10 },

  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },

  stepBadge: {
    color: BRAND,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 7,
    fontSize: 9,
    fontWeight: '800',
  },

  content: { padding: 20, paddingBottom: 45 },

  heading: {
    fontSize: 21,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 7,
  },

  subtitle: {
    color: '#64748b',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 18,
  },

  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginBottom: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },

  optionSelected: { backgroundColor: BRAND, borderColor: BRAND },

  optionText: { flex: 1, marginLeft: 13 },

  optionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1e293b',
  },

  optionDescription: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 4,
    lineHeight: 17,
  },

  optionPrice: {
    fontSize: 13,
    fontWeight: '900',
    color: BRAND,
    marginTop: 6,
  },

  whiteText: { color: '#fff' },

  whiteMuted: { color: '#e0e7ff' },

  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
    marginTop: 14,
    marginBottom: 6,
  },

  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 11,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 13,
    color: '#0f172a',
    fontSize: 14,
  },

  multiline: {
    minHeight: 85,
    paddingTop: 12,
    textAlignVertical: 'top',
  },

  personCard: {
    padding: 15,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 15,
    backgroundColor: '#f8fafc',
  },

  personHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  personTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },

  uploadSection: { marginTop: 5 },

  uploadButton: {
    minHeight: 45,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 10,
    backgroundColor: '#eff6ff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },

  uploadText: { color: BRAND, fontWeight: '700', fontSize: 12 },

  filePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 9,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    gap: 10,
  },

  previewImage: { width: 48, height: 48, borderRadius: 7 },

  signatureThumbnail: { width: 65, height: 42 },

  fileName: {
    flex: 1,
    fontSize: 12,
    color: '#334155',
    fontWeight: '700',
  },

  fileReady: { color: '#16a34a', fontSize: 11, marginTop: 3 },

  signatureChoices: { flexDirection: 'row', gap: 9 },

  signatureButton: {
    flex: 1,
    minHeight: 45,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 10,
    backgroundColor: '#eff6ff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },

  signaturePreview: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 8,
  },

  signatureImage: { width: '100%', height: 75 },

  changeSignature: { alignItems: 'flex-end', marginTop: 7 },

  changeText: { color: BRAND, fontSize: 12, fontWeight: '700' },

  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 11,
    borderStyle: 'dashed',
  },

  addButtonText: { color: BRAND, fontWeight: '800', marginLeft: 8 },

  reviewCard: {
    paddingHorizontal: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 13,
    backgroundColor: '#f8fafc',
  },

  reviewRow: {
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },

  reviewLabel: { color: '#64748b', fontSize: 12 },

  reviewValue: {
    color: '#0f172a',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 4,
  },

  notice: {
    flexDirection: 'row',
    gap: 9,
    padding: 13,
    marginTop: 17,
    backgroundColor: '#eff6ff',
    borderRadius: 11,
  },

  noticeText: {
    flex: 1,
    color: '#1e40af',
    fontSize: 12,
    lineHeight: 18,
  },

  primaryButton: {
    height: 52,
    backgroundColor: BRAND,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 25,
  },

  primaryButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
  },

  pinOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
  },

  pinCard: {
    width: '100%',
    maxWidth: 390,
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },

  pinIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#eff6ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
  },

  pinTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
  },

  pinDescription: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 9,
    marginBottom: 20,
  },

  pinInput: {
    width: '100%',
    height: 55,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: 12,
    color: '#0f172a',
    marginBottom: 17,
  },

  pinConfirmButton: {
    width: '100%',
    height: 51,
    backgroundColor: BRAND,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  pinConfirmText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
  },

  pinCancelButton: {
    paddingVertical: 14,
    alignItems: 'center',
  },

  pinCancelText: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '700',
  },

  signatureModal: {
    flex: 1,
    backgroundColor: '#fff',
    paddingTop: 50,
  },

  signatureModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 15,
  },

  signatureModalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },

  signatureInstruction: {
    color: '#64748b',
    fontSize: 13,
    paddingHorizontal: 20,
    paddingBottom: 10,
  },

  signaturePad: {
    flex: 1,
    margin: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
});
