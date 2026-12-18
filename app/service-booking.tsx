/**
 * Service Booking Screen (Stage 4: Connected to Cloud Firestore `services`)
 *
 * Allows customers to book Installation, General servicing, Filter replacement,
 * Repair, or Maintenance, stores requests in Firestore `services`, and displays
 * the customer's submitted service requests and technician/admin updates.
 */

import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { AddressSearchPicker } from "../components/aquapure/AddressSearchPicker";
import { ProductImage } from "../components/aquapure/ProductImage";
import {
  AnimatedButton,
  AnimatedFadeIn,
  AppPopupModal,
  useResponsiveLayout,
} from "../components/aquapure/ResponsiveShell";
import {
  AQUAPURE_COLORS,
  AQUAPURE_RADIUS,
  AQUAPURE_SHADOW,
  AQUAPURE_SPACING,
} from "../constants/aquapureTheme";
import { useAuth } from "../context/AuthContext";
import { useProducts } from "../context/ProductsContext";
import { SERVICE_TYPES, type ProductCategoryName } from "../data/catalogData";
import { db, isFirebaseConfigured } from "../services/firebaseConfig";
import { getFriendlyFirebaseErrorMessage } from "../services/firebaseErrorHelper";
import { formatOpenStreetMapFullAddress } from "../services/locationService";
import { fetchCustomerOrdersFromFirestore } from "../services/orderService";
import {
  fetchCustomerServiceRequests,
  submitServiceRequestToFirestore,
  type ServiceBookingStatus,
  type ServiceRequestRecord,
} from "../services/serviceRequestService";
import {
  sanitizeNameInput,
  sanitizePhoneInput,
  validatePersonName,
  validatePhoneNumber,
} from "../services/validationHelper";

interface PurchasedPurifierItem {
  productId: string;
  productName: string;
  category: ProductCategoryName;
  imageUrl: string;
  orderNumber: string;
  purchasedDate: string;
}

type ServiceFieldKey =
  | "customerName"
  | "customerPhone"
  | "purifierModel"
  | "preferredDate"
  | "serviceAddress"
  | "problemDescription";

const SERVICE_STATUS_COLORS: Record<
  ServiceBookingStatus,
  { color: string; background: string }
> = {
  Pending: {
    color: AQUAPURE_COLORS.warning,
    background: AQUAPURE_COLORS.warningBackground,
  },
  Approved: {
    color: AQUAPURE_COLORS.success,
    background: AQUAPURE_COLORS.successBackground,
  },
  Assigned: {
    color: AQUAPURE_COLORS.info,
    background: AQUAPURE_COLORS.infoBackground,
  },
  "In Progress": {
    color: AQUAPURE_COLORS.primary,
    background: AQUAPURE_COLORS.primaryLight,
  },
  Completed: {
    color: AQUAPURE_COLORS.success,
    background: AQUAPURE_COLORS.successBackground,
  },
  Rejected: {
    color: AQUAPURE_COLORS.danger,
    background: AQUAPURE_COLORS.dangerBackground,
  },
  Cancelled: {
    color: AQUAPURE_COLORS.danger,
    background: AQUAPURE_COLORS.dangerBackground,
  },
};

export default function ServiceBookingScreen() {
  const router = useRouter();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const insets = useSafeAreaInsets();
  const { narrowContainerStyle } = useResponsiveLayout();
  const { currentUser, userProfile, isAuthenticated } = useAuth();
  const { productList } = useProducts();

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [selectedProductId, setSelectedProductId] = useState<string | undefined>(
    undefined
  );
  const [purifierModel, setPurifierModel] = useState("");
  const [selectedServiceType, setSelectedServiceType] = useState(
    SERVICE_TYPES[0]
  );
  const [preferredDate, setPreferredDate] = useState("");
  const [serviceAddress, setServiceAddress] = useState("");
  const [problemDescription, setProblemDescription] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrorMessage, setFormErrorMessage] = useState<string | null>(null);
  const [bookingSuccessMessage, setBookingSuccessMessage] = useState<
    string | null
  >(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<ServiceFieldKey, string>>
  >({});

  const [purchasedProducts, setPurchasedProducts] = useState<
    PurchasedPurifierItem[]
  >([]);
  const [isLoadingPurchased, setIsLoadingPurchased] = useState(false);

  const [myRequests, setMyRequests] = useState<ServiceRequestRecord[]>([]);
  const [isLoadingRequests, setIsLoadingRequests] = useState(false);
  const [popupState, setPopupState] = useState<{
    visible: boolean;
    title: string;
    message: string;
    variant: "success" | "error";
  }>({
    visible: false,
    title: "",
    message: "",
    variant: "success",
  });

  function clearFieldError(key: ServiceFieldKey) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  // Pre-fill customer details from their Firestore profile.
  useEffect(() => {
    if (!userProfile) return;
    setCustomerName((prev) => prev || userProfile.fullName || "");
    setCustomerPhone((prev) => prev || userProfile.phone || "");

    const combinedAddress = [
      userProfile.addressLine,
      userProfile.city,
      userProfile.state,
      userProfile.pincode,
    ]
      .filter(Boolean)
      .join(", ");
    if (combinedAddress) {
      setServiceAddress((prev) => prev || combinedAddress);
    }
  }, [userProfile]);

  const loadCustomerRequests = useCallback(async () => {
    if (!isAuthenticated || !currentUser) {
      setMyRequests([]);
      setPurchasedProducts([]);
      return;
    }

    setIsLoadingRequests(true);
    setIsLoadingPurchased(true);
    try {
      const [records, customerOrders] = await Promise.all([
        fetchCustomerServiceRequests(currentUser.uid),
        fetchCustomerOrdersFromFirestore(currentUser.uid).catch(() => []),
      ]);
      setMyRequests(records);

      const seenProducts = new Map<string, PurchasedPurifierItem>();
      for (const order of customerOrders) {
        if (order.status === "Cancelled") continue;
        for (const item of order.items) {
          const key = item.productId || item.productName;
          if (!key || seenProducts.has(key)) continue;
          seenProducts.set(key, {
            productId: item.productId,
            productName: item.productName,
            category: (item.category || "RO Water Purifiers") as ProductCategoryName,
            imageUrl: item.imageUrl,
            orderNumber: order.orderNumber,
            purchasedDate: order.createdAtLabel,
          });
        }
      }
      const uniquePurchased = Array.from(seenProducts.values());
      setPurchasedProducts(uniquePurchased);

      if (uniquePurchased.length > 0) {
        setPurifierModel((prev) => prev || uniquePurchased[0].productName);
        setSelectedProductId((prev) => prev || uniquePurchased[0].productId);
      }
    } catch (error) {
      console.warn("[AquaPure Service] Failed to load requests:", error);
    } finally {
      setIsLoadingRequests(false);
      setIsLoadingPurchased(false);
    }
  }, [currentUser, isAuthenticated]);

  useFocusEffect(
    useCallback(() => {
      loadCustomerRequests();
    }, [loadCustomerRequests])
  );

  useEffect(() => {
    loadCustomerRequests();
  }, [loadCustomerRequests]);

  // Real-time sync for customer's service requests & purchased orders without refresh.
  useEffect(() => {
    if (!isFirebaseConfigured || !isAuthenticated || !currentUser) return;

    const servicesQuery = query(
      collection(db, "services"),
      where("userId", "==", currentUser.uid)
    );
    const ordersQuery = query(
      collection(db, "orders"),
      where("userId", "==", currentUser.uid)
    );

    const unsubServices = onSnapshot(
      servicesQuery,
      () => {
        loadCustomerRequests();
      },
      () => undefined
    );
    const unsubOrders = onSnapshot(
      ordersQuery,
      () => {
        loadCustomerRequests();
      },
      () => undefined
    );

    return () => {
      unsubServices();
      unsubOrders();
    };
  }, [isAuthenticated, currentUser, loadCustomerRequests]);

  async function handleSubmitServiceRequest() {
    setFormErrorMessage(null);
    setBookingSuccessMessage(null);

    if (!isAuthenticated || !currentUser) {
      if (Platform.OS === "web") {
        router.push("/(auth)/login");
        return;
      }
      Alert.alert(
        "Sign In Required",
        "Please sign in with your customer account to submit and track a service request.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Sign In", onPress: () => router.push("/(auth)/login") },
        ]
      );
      return;
    }

    const nextErrors: Partial<Record<ServiceFieldKey, string>> = {};
    const nameErr = validatePersonName(customerName, "Customer name");
    if (nameErr) nextErrors.customerName = nameErr;

    const phoneErr = validatePhoneNumber(customerPhone);
    if (phoneErr) nextErrors.customerPhone = phoneErr;

    const normalizedPhone = sanitizePhoneInput(customerPhone);

    if (!purifierModel.trim()) {
      nextErrors.purifierModel =
        "Select a purchased product or enter your purifier model.";
    }

    if (!preferredDate.trim()) {
      nextErrors.preferredDate = "Preferred visit date is required.";
    }

    if (serviceAddress.trim().length < 6) {
      nextErrors.serviceAddress = "Complete service address is required.";
    }

    if (!problemDescription.trim()) {
      nextErrors.problemDescription = "Please describe the issue.";
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const msg = "Please complete the highlighted required fields.";
      setFormErrorMessage(msg);
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      setPopupState({
        visible: true,
        title: "Missing Required Details",
        message: msg,
        variant: "error",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const createdRequest = await submitServiceRequestToFirestore({
        userId: currentUser.uid,
        customerEmail: currentUser.email ?? userProfile?.email ?? "",
        customerName,
        phone: normalizedPhone,
        productId: selectedProductId,
        purifierModel,
        serviceType: selectedServiceType,
        preferredDate,
        address: serviceAddress,
        problemDescription,
      });

      setProblemDescription("");
      setPreferredDate("");
      await loadCustomerRequests();

      const successText = `Service Request ${createdRequest.requestNumber} (${createdRequest.serviceType}) has been booked with status Pending.`;
      setBookingSuccessMessage(successText);
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      setPopupState({
        visible: true,
        title: "Service Request Booked",
        message: successText,
        variant: "success",
      });
    } catch (error) {
      const errMsg = getFriendlyFirebaseErrorMessage(error);
      setFormErrorMessage(errMsg);
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      setPopupState({
        visible: true,
        title: "Booking Failed",
        message: errMsg,
        variant: "error",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  const quickProducts = productList.slice(0, 4);

  return (
    <SafeAreaView style={styles.safeArea} edges={["bottom"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flexOne}>
        <ScrollView
          ref={scrollViewRef}
          style={styles.screen}
          contentContainerStyle={[
            styles.scrollContent,
            narrowContainerStyle,
            { paddingBottom: Math.max(insets.bottom, 24) + 24 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={isLoadingRequests}
              onRefresh={loadCustomerRequests}
              tintColor={AQUAPURE_COLORS.primary}
            />
          }
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <AnimatedFadeIn>
          <Text style={styles.heading}>Book Water Purifier Service</Text>
          <Text style={styles.subheading}>
            Select one of your purchased purifiers, describe the issue, and pick a
            preferred visit date.
          </Text>

          {bookingSuccessMessage ? (
            <View style={styles.successBanner}>
              <Ionicons
                name="checkmark-circle"
                size={20}
                color={AQUAPURE_COLORS.success}
              />
              <Text style={styles.successText}>{bookingSuccessMessage}</Text>
            </View>
          ) : null}

          {!isAuthenticated ? (
            <View style={styles.authNoticeCard}>
              <Ionicons
                name="person-circle-outline"
                size={22}
                color={AQUAPURE_COLORS.primary}
              />
              <Text style={styles.authNoticeText}>
                Sign in to save service bookings and track technician updates.
              </Text>
              <Pressable
                onPress={() => router.push("/(auth)/login")}
                style={styles.authNoticeBtn}>
                <Text style={styles.authNoticeBtnText}>Sign In</Text>
              </Pressable>
            </View>
          ) : null}

          <View style={styles.card}>
            {formErrorMessage ? (
              <View style={styles.errorBanner}>
                <Ionicons
                  name="alert-circle-outline"
                  size={18}
                  color={AQUAPURE_COLORS.danger}
                />
                <Text style={styles.errorText}>{formErrorMessage}</Text>
              </View>
            ) : null}

            <Text style={styles.label}>Service Type</Text>
            <View style={styles.chipGrid}>
              {SERVICE_TYPES.map((serviceType) => {
                const isSelected = selectedServiceType === serviceType;
                return (
                  <Pressable
                    key={serviceType}
                    onPress={() => setSelectedServiceType(serviceType)}
                    style={[
                      styles.typeChip,
                      isSelected && styles.typeChipSelected,
                    ]}>
                    <Text
                      style={[
                        styles.typeChipText,
                        isSelected && styles.typeChipTextSelected,
                      ]}>
                      {serviceType}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text
              style={[
                styles.label,
                fieldErrors.customerName && styles.labelError,
              ]}>
              Customer Name *
            </Text>
            <TextInput
              value={customerName}
              onChangeText={(text) => {
                setCustomerName(sanitizeNameInput(text));
                clearFieldError("customerName");
              }}
              placeholder="Full name (letters only)"
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={[
                styles.input,
                fieldErrors.customerName && styles.inputError,
              ]}
            />
            {fieldErrors.customerName ? (
              <Text style={styles.fieldErrorText}>
                {fieldErrors.customerName}
              </Text>
            ) : null}

            <Text
              style={[
                styles.label,
                fieldErrors.customerPhone && styles.labelError,
              ]}>
              Phone Number *
            </Text>
            <TextInput
              value={customerPhone}
              onChangeText={(text) => {
                setCustomerPhone(sanitizePhoneInput(text));
                clearFieldError("customerPhone");
              }}
              keyboardType="phone-pad"
              maxLength={10}
              placeholder="10-digit mobile number"
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={[
                styles.input,
                fieldErrors.customerPhone && styles.inputError,
              ]}
            />
            {fieldErrors.customerPhone ? (
              <Text style={styles.fieldErrorText}>
                {fieldErrors.customerPhone}
              </Text>
            ) : null}

            <Text
              style={[
                styles.label,
                fieldErrors.purifierModel && styles.labelError,
              ]}>
              Select Purchased Product / Purifier Model *
            </Text>

            {isAuthenticated ? (
              isLoadingPurchased ? (
                <View style={styles.purchasedLoadingRow}>
                  <ActivityIndicator
                    size="small"
                    color={AQUAPURE_COLORS.primary}
                  />
                  <Text style={styles.purchasedLoadingText}>
                    Loading your purchased products...
                  </Text>
                </View>
              ) : purchasedProducts.length > 0 ? (
                <View style={styles.purchasedList}>
                  {purchasedProducts.map((item) => {
                    const isSelected =
                      purifierModel.trim() === item.productName.trim() &&
                      (!selectedProductId ||
                        selectedProductId === item.productId);
                    return (
                      <Pressable
                        key={`${item.productId}-${item.orderNumber}`}
                        onPress={() => {
                          setSelectedProductId(item.productId);
                          setPurifierModel(item.productName);
                          clearFieldError("purifierModel");
                        }}
                        style={[
                          styles.purchasedCard,
                          isSelected && styles.purchasedCardSelected,
                        ]}>
                        <ProductImage
                          imageUrl={item.imageUrl}
                          productName={item.productName}
                          category={item.category}
                          style={styles.purchasedThumb}
                          iconSize={22}
                          showCategoryBadge={false}
                        />
                        <View style={styles.purchasedInfo}>
                          <Text
                            numberOfLines={1}
                            style={styles.purchasedName}>
                            {item.productName}
                          </Text>
                          <Text style={styles.purchasedMeta}>
                            Order {item.orderNumber} • {item.purchasedDate}
                          </Text>
                        </View>
                        <Ionicons
                          name={
                            isSelected
                              ? "checkmark-circle"
                              : "radio-button-off"
                          }
                          size={22}
                          color={
                            isSelected
                              ? AQUAPURE_COLORS.primary
                              : AQUAPURE_COLORS.textLight
                          }
                        />
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <Text style={styles.noPurchasedNote}>
                  No past online orders found yet—pick a model below or type your
                  purifier name.
                </Text>
              )
            ) : null}

            <TextInput
              value={purifierModel}
              onChangeText={(text) => {
                setSelectedProductId(undefined);
                setPurifierModel(text);
                clearFieldError("purifierModel");
              }}
              placeholder="e.g., AquaPure Crest Pro 12L RO"
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={[
                styles.input,
                fieldErrors.purifierModel && styles.inputError,
              ]}
            />
            {fieldErrors.purifierModel ? (
              <Text style={styles.fieldErrorText}>
                {fieldErrors.purifierModel}
              </Text>
            ) : null}

            {quickProducts.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.quickProductsRow}>
                {quickProducts.map((product) => (
                  <Pressable
                    key={product.id}
                    onPress={() => {
                      setSelectedProductId(product.id);
                      setPurifierModel(product.name);
                      clearFieldError("purifierModel");
                    }}
                    style={styles.quickProductChip}>
                    <Text style={styles.quickProductText}>{product.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}

            <Text
              style={[
                styles.label,
                fieldErrors.preferredDate && styles.labelError,
              ]}>
              Preferred Date *
            </Text>
            <TextInput
              value={preferredDate}
              onChangeText={(text) => {
                setPreferredDate(text);
                clearFieldError("preferredDate");
              }}
              placeholder="e.g., 20 Dec 2026 (Morning)"
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={[
                styles.input,
                fieldErrors.preferredDate && styles.inputError,
              ]}
            />
            {fieldErrors.preferredDate ? (
              <Text style={styles.fieldErrorText}>
                {fieldErrors.preferredDate}
              </Text>
            ) : null}

            <Text
              style={[
                styles.label,
                fieldErrors.serviceAddress && styles.labelError,
              ]}>
              Service Address *
            </Text>
            <AddressSearchPicker
              title="Auto-Fill Service Address (OpenStreetMap)"
              onSelectAddress={(selectedLocation) => {
                const formatted = formatOpenStreetMapFullAddress(selectedLocation);
                setServiceAddress(formatted || selectedLocation.displayName);
                clearFieldError("serviceAddress");
              }}
            />
            <TextInput
              value={serviceAddress}
              onChangeText={(text) => {
                setServiceAddress(text);
                clearFieldError("serviceAddress");
              }}
              multiline
              placeholder="House no, street, landmark, city, pincode"
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={[
                styles.input,
                styles.multilineInput,
                fieldErrors.serviceAddress && styles.inputError,
              ]}
            />
            {fieldErrors.serviceAddress ? (
              <Text style={styles.fieldErrorText}>
                {fieldErrors.serviceAddress}
              </Text>
            ) : null}

            <Text
              style={[
                styles.label,
                fieldErrors.problemDescription && styles.labelError,
              ]}>
              Issue Description *
            </Text>
            <TextInput
              value={problemDescription}
              onChangeText={(text) => {
                setProblemDescription(text);
                clearFieldError("problemDescription");
              }}
              multiline
              placeholder="Describe low water flow, taste change, leakage, or installation need..."
              placeholderTextColor={AQUAPURE_COLORS.textLight}
              style={[
                styles.input,
                styles.multilineInput,
                fieldErrors.problemDescription && styles.inputError,
              ]}
            />
            {fieldErrors.problemDescription ? (
              <Text style={styles.fieldErrorText}>
                {fieldErrors.problemDescription}
              </Text>
            ) : null}

            <AnimatedButton
              title="Submit Service Request"
              variant="primary"
              loading={isSubmitting}
              onPress={handleSubmitServiceRequest}
              style={styles.submitButton}
            />
          </View>

          {isAuthenticated ? (
            <View style={styles.historySection}>
              <Text style={styles.historyTitle}>My Service Requests</Text>

              {isLoadingRequests && myRequests.length === 0 ? (
                <ActivityIndicator
                  color={AQUAPURE_COLORS.primary}
                  style={styles.historyLoader}
                />
              ) : myRequests.length === 0 ? (
                <View style={styles.emptyHistoryCard}>
                  <Text style={styles.emptyHistoryText}>
                    You have not submitted any service requests yet.
                  </Text>
                </View>
              ) : (
                myRequests.map((req) => {
                  const statusStyle = SERVICE_STATUS_COLORS[req.status];
                  return (
                    <View key={req.id} style={styles.historyCard}>
                      <View style={styles.historyTopRow}>
                        <Text style={styles.requestNumber}>
                          {req.requestNumber}
                        </Text>
                        <View
                          style={[
                            styles.statusBadge,
                            { backgroundColor: statusStyle.background },
                          ]}>
                          <Text
                            style={[
                              styles.statusText,
                              { color: statusStyle.color },
                            ]}>
                            {req.status}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.historyServiceType}>
                        {req.serviceType} • {req.purifierModel}
                      </Text>
                      <Text style={styles.historyMeta}>
                        Preferred Date: {req.preferredDate} • Booked:{" "}
                        {req.createdAtLabel}
                      </Text>
                      <Text style={styles.historyDesc}>
                        {req.problemDescription}
                      </Text>

                      {req.assignedTechnician ? (
                        <Text style={styles.technicianText}>
                          Technician: {req.assignedTechnician}
                        </Text>
                      ) : null}

                      {req.adminRemarks ? (
                        <Text style={styles.remarksText}>
                          Service Note: {req.adminRemarks}
                        </Text>
                      ) : null}
                    </View>
                  );
                })
              )}
            </View>
          ) : null}
          </AnimatedFadeIn>
        </ScrollView>
      </KeyboardAvoidingView>

      <AppPopupModal
        visible={popupState.visible}
        title={popupState.title}
        message={popupState.message}
        variant={popupState.variant}
        onClose={() => setPopupState((prev) => ({ ...prev, visible: false }))}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flexOne: { flex: 1 },
  safeArea: {
    flex: 1,
    backgroundColor: AQUAPURE_COLORS.background,
  },
  screen: {
    flex: 1,
    backgroundColor: AQUAPURE_COLORS.background,
  },
  scrollContent: {
    padding: AQUAPURE_SPACING.lg,
    paddingBottom: 40,
  },
  heading: {
    fontSize: 20,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  subheading: {
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 4,
    marginBottom: AQUAPURE_SPACING.lg,
  },
  authNoticeCard: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: AQUAPURE_SPACING.sm,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    borderRadius: AQUAPURE_RADIUS.md,
    padding: AQUAPURE_SPACING.md,
    marginBottom: AQUAPURE_SPACING.md,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.primary,
  },
  authNoticeText: {
    flex: 1,
    fontSize: 12,
    color: AQUAPURE_COLORS.primaryDark,
    fontWeight: "600",
  },
  authNoticeBtn: {
    backgroundColor: AQUAPURE_COLORS.primary,
    borderRadius: AQUAPURE_RADIUS.sm,
    paddingHorizontal: AQUAPURE_SPACING.md,
    paddingVertical: 7,
  },
  authNoticeBtnText: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 12,
    fontWeight: "700",
  },
  card: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.lg,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    ...AQUAPURE_SHADOW,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: AQUAPURE_SPACING.sm,
    backgroundColor: AQUAPURE_COLORS.dangerBackground,
    borderRadius: AQUAPURE_RADIUS.sm,
    padding: AQUAPURE_SPACING.md,
    marginBottom: AQUAPURE_SPACING.sm,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: AQUAPURE_COLORS.danger,
  },
  successBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: AQUAPURE_SPACING.sm,
    backgroundColor: AQUAPURE_COLORS.successBackground,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.success,
    borderRadius: AQUAPURE_RADIUS.md,
    padding: AQUAPURE_SPACING.md,
    marginBottom: AQUAPURE_SPACING.md,
  },
  successText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.success,
    lineHeight: 18,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: AQUAPURE_COLORS.text,
    marginTop: AQUAPURE_SPACING.md,
    marginBottom: 6,
  },
  labelError: {
    color: AQUAPURE_COLORS.danger,
  },
  purchasedLoadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: AQUAPURE_SPACING.sm,
    marginBottom: AQUAPURE_SPACING.sm,
  },
  purchasedLoadingText: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
  },
  purchasedList: {
    gap: AQUAPURE_SPACING.sm,
    marginBottom: AQUAPURE_SPACING.sm,
  },
  purchasedCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: AQUAPURE_SPACING.md,
    padding: AQUAPURE_SPACING.sm,
    borderRadius: AQUAPURE_RADIUS.md,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    backgroundColor: AQUAPURE_COLORS.background,
  },
  purchasedCardSelected: {
    borderColor: AQUAPURE_COLORS.primary,
    backgroundColor: AQUAPURE_COLORS.primaryLight,
  },
  purchasedThumb: {
    width: 44,
    height: 44,
    borderRadius: AQUAPURE_RADIUS.sm,
    backgroundColor: AQUAPURE_COLORS.secondary,
  },
  purchasedInfo: {
    flex: 1,
    minWidth: 0,
  },
  purchasedName: {
    fontSize: 13,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
  },
  purchasedMeta: {
    fontSize: 11,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 2,
  },
  noPurchasedNote: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginBottom: AQUAPURE_SPACING.sm,
    fontStyle: "italic",
  },
  chipGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: AQUAPURE_SPACING.sm,
  },
  typeChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: AQUAPURE_RADIUS.full,
    backgroundColor: AQUAPURE_COLORS.background,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
  },
  typeChipSelected: {
    backgroundColor: AQUAPURE_COLORS.primary,
    borderColor: AQUAPURE_COLORS.primary,
  },
  typeChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: AQUAPURE_COLORS.textMuted,
  },
  typeChipTextSelected: {
    color: AQUAPURE_COLORS.secondary,
  },
  input: {
    backgroundColor: AQUAPURE_COLORS.background,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    borderRadius: AQUAPURE_RADIUS.md,
    paddingHorizontal: AQUAPURE_SPACING.md,
    paddingVertical: 11,
    fontSize: 14,
    color: AQUAPURE_COLORS.text,
  },
  inputError: {
    borderColor: AQUAPURE_COLORS.danger,
    borderWidth: 1.5,
    backgroundColor: AQUAPURE_COLORS.dangerBackground,
  },
  fieldErrorText: {
    fontSize: 11,
    fontWeight: "600",
    color: AQUAPURE_COLORS.danger,
    marginTop: 4,
  },
  multilineInput: {
    minHeight: 76,
    textAlignVertical: "top",
  },
  quickProductsRow: {
    marginTop: AQUAPURE_SPACING.sm,
  },
  quickProductChip: {
    backgroundColor: AQUAPURE_COLORS.primaryLight,
    borderRadius: AQUAPURE_RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: AQUAPURE_SPACING.sm,
  },
  quickProductText: {
    fontSize: 11,
    fontWeight: "600",
    color: AQUAPURE_COLORS.primary,
  },
  submitButton: {
    marginTop: AQUAPURE_SPACING.xl,
    backgroundColor: AQUAPURE_COLORS.primary,
    borderRadius: AQUAPURE_RADIUS.md,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: AQUAPURE_COLORS.secondary,
    fontSize: 15,
    fontWeight: "700",
  },
  historySection: {
    marginTop: AQUAPURE_SPACING.xl,
  },
  historyTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
    marginBottom: AQUAPURE_SPACING.md,
  },
  historyLoader: {
    marginVertical: AQUAPURE_SPACING.lg,
  },
  emptyHistoryCard: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.md,
    padding: AQUAPURE_SPACING.lg,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    alignItems: "center",
  },
  emptyHistoryText: {
    fontSize: 13,
    color: AQUAPURE_COLORS.textMuted,
  },
  historyCard: {
    backgroundColor: AQUAPURE_COLORS.secondary,
    borderRadius: AQUAPURE_RADIUS.lg,
    padding: AQUAPURE_SPACING.lg,
    marginBottom: AQUAPURE_SPACING.md,
    borderWidth: 1,
    borderColor: AQUAPURE_COLORS.border,
    ...AQUAPURE_SHADOW,
  },
  historyTopRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 6,
  },
  requestNumber: {
    fontSize: 13,
    fontWeight: "700",
    color: AQUAPURE_COLORS.primary,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: AQUAPURE_RADIUS.full,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },
  historyServiceType: {
    fontSize: 14,
    fontWeight: "700",
    color: AQUAPURE_COLORS.text,
    marginTop: AQUAPURE_SPACING.sm,
  },
  historyMeta: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 3,
  },
  historyDesc: {
    fontSize: 12,
    color: AQUAPURE_COLORS.text,
    marginTop: 6,
    lineHeight: 17,
  },
  technicianText: {
    fontSize: 12,
    fontWeight: "600",
    color: AQUAPURE_COLORS.primary,
    marginTop: 6,
  },
  remarksText: {
    fontSize: 12,
    color: AQUAPURE_COLORS.textMuted,
    marginTop: 4,
    fontStyle: "italic",
  },
});
