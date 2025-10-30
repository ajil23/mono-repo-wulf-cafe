"use client";

import { useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ArrowLeft, CheckCircle } from "lucide-react";
import { toast } from "sonner";

// Hooks
import { useFloorTables } from "@/lib/hooks/useTables";
import { useCustomerMenu } from "@/lib/hooks/useMenu";
import { useCreateWalkInOrder } from "@/lib/hooks/useOrder";
import { useCashierSocket } from "@/lib/hooks/socket/useCashierSocket";
import { useCashierOrderStore } from "@/lib/stores/cashierOrder.store";

// Components
import TableSelector from "./components/TableSelector";
import MenuSelector from "./components/MenuSelector";
import CustomerInfoForm from "./components/CustomerInfoForm";
import PaymentMethodSelector from "./components/PaymentMethodSelector";
import OrderSummaryCard from "./components/OrderSummaryCard";
import { ErrorDisplay } from "@/components/error/ErrorDisplay";

export default function CashierPage() {
  const router = useRouter();

  // Cashier store
  const {
    currentStep,
    setCurrentStep,
    selectedTables,
    setSelectedTables,
    cartItems,
    addCartItem,
    updateCartItemQuantity,
    updateCartItemNote,
    customerName,
    customerPhone,
    notes,
    setCustomerInfo,
    paymentMethod,
    setPaymentMethod,
    getTotalAmount,
    canProceedToMenu,
    canProceedToCustomer,
    canProceedToPayment,
    canConfirmOrder,
    reset,
    clearExpiredOrder,
  } = useCashierOrderStore();

  // API queries
  const {
    data: tablesData,
    isLoading: isLoadingTables,
    error: tablesError,
  } = useFloorTables({ limit: 100 });

  const {
    data: menuData,
    isLoading: isLoadingMenu,
    error: menuError,
  } = useCustomerMenu();

  // Extract categories and inject category into items
  const { categories, menuItemsWithCategory } = useMemo(() => {
    if (!menuData || menuData.length === 0) {
      return { categories: ["All"], menuItemsWithCategory: [] };
    }

    const categorySet = new Set<string>();
    menuData.forEach((cat) => {
      if (cat.name) {
        categorySet.add(cat.name);
      }
    });

    const cats = ["All", ...Array.from(categorySet).sort()];

    const items = menuData.flatMap((category) =>
      category.items
        .filter(() => category.name)
        .map((item) => ({
          ...item,
          category: category.name,
        }))
    );

    return {
      categories: cats,
      menuItemsWithCategory: items,
    };
  }, [menuData]);

  // Mutations
  const createOrderMutation = useCreateWalkInOrder();

  // Socket
  const { isConnected } = useCashierSocket({
    enableToast: true,

    onTableBatchUpdated: (data) => {
      console.log(
        "Batch update:",
        data.updatedCount,
        "tables →",
        data.newStatus
      );

      if (
        data.newStatus !== "AVAILABLE" &&
        data.tableIds &&
        Array.isArray(data.tableIds)
      ) {
        const affectedSelectedTables = selectedTables.filter((selected) =>
          data.tableIds.includes(selected.id)
        );

        if (affectedSelectedTables.length > 0) {
          const labels = affectedSelectedTables.map((t) => t.label).join(", ");
          toast.warning(`Meja tidak tersedia lagi`, {
            description: `${labels} telah dihapus dari pilihan`,
            duration: 3000,
          });

          const newSelectedTables = selectedTables.filter(
            (t) => !data.tableIds.includes(t.id)
          );
          setSelectedTables(newSelectedTables);
        }
      }
    },

    onQrScanned: (data) => {
      console.log("📱 QR Scanned - Table:", data.tableLabel);

      const isInSelection = selectedTables.some((t) => t.id === data.tableId);
      if (isInSelection) {
        toast.warning(`Meja ${data.tableLabel} sedang digunakan customer`, {
          description: "Meja telah dihapus dari pilihan",
          duration: 3000,
        });
        setSelectedTables(selectedTables.filter((t) => t.id !== data.tableId));
      }
    },

    onSessionExpired: (data) => {
      console.log("Session expired - Table:", data.tableId);

      const isInSelection = selectedTables.some((t) => t.id === data.tableId);
      if (isInSelection) {
        setSelectedTables(selectedTables.filter((t) => t.id !== data.tableId));
      }
    },

    onPaymentFailed: (data) => {
      console.log("❌ Payment failed from socket:", data);
      toast.error("Pembayaran gagal", {
        description: "Order telah dibatalkan",
        duration: 4000,
      });
    },

    // FIXED: Handle ORDER_CANCELLED (bukan PAYMENT_CANCELLED)
    onOrderCancelled: (data) => {
      console.log("🚫 ORDER_CANCELLED from socket:", data);
      toast.warning("Order dibatalkan", {
        description: `Order #${data.orderId} - Stock dikembalikan`,
        duration: 4000,
      });
    },
  });

  // Auto-check expired order on page mount
  useEffect(() => {
    const hasExpired = clearExpiredOrder();
    if (hasExpired) {
      toast.info("Pesanan sebelumnya sudah expired dan dibersihkan", {
        duration: 3000,
      });
    }
  }, []);

  // Calculate step index for progress
  const steps = ["tables", "menu", "customer", "payment"];
  const stepIndex = steps.indexOf(currentStep);

  // Navigation handlers
  const handleContinue = () => {
    if (currentStep === "tables" && canProceedToMenu()) {
      setCurrentStep("menu");
    } else if (currentStep === "menu" && canProceedToCustomer()) {
      setCurrentStep("customer");
    } else if (currentStep === "customer" && canProceedToPayment()) {
      setCurrentStep("payment");
    } else if (currentStep === "payment" && canConfirmOrder()) {
      handleConfirmOrder();
    }
  };

  const handleBack = () => {
    if (currentStep === "menu") setCurrentStep("tables");
    else if (currentStep === "customer") setCurrentStep("menu");
    else if (currentStep === "payment") setCurrentStep("customer");
  };

  // ========================================
  // MODIFIED: Order creation with redirect
  // ========================================
  const handleConfirmOrder = async () => {
    if (!canConfirmOrder() || !paymentMethod) return;

    try {
      const orderData = {
        source: "WALK_IN" as const,
        tableIds: selectedTables.map((t) => t.id),
        customerName: customerName || undefined,
        customerPhone: customerPhone || undefined,
        notes: notes || undefined,
        orderItems: cartItems.map((item) => ({
          menuItemId: item.menuItem.id,
          qty: item.quantity,
          note: item.note || undefined,
        })),
      };

      console.log("🔄 Creating walk-in order...");
      const response = await createOrderMutation.mutateAsync(orderData);

      console.log("✅ Order created successfully", {
        orderId: response.order.id,
        paymentRef: response.paymentReference,
      });

      // Redirect to payment processing page
      const paymentProcessUrl = `/staff/cashier/payment/process?orderId=${response.order.id}&ref=${response.paymentReference}&method=${paymentMethod}`;

      // Don't reset here - let payment page handle it
      // Reset will happen when user comes back to cashier page or after successful payment
      router.push(paymentProcessUrl);
    } catch (error: any) {
      console.error("❌ Failed to create order:", error);
      toast.error("Gagal membuat pesanan", {
        description: error.message || "Terjadi kesalahan",
        duration: 4000,
      });
    }
  };

  // Get continue button label
  const getContinueLabel = () => {
    if (currentStep === "tables") return "Pilih Menu";
    if (currentStep === "menu") return "Isi Data Pelanggan";
    if (currentStep === "customer") return "Pilih Pembayaran";
    if (currentStep === "payment") return "Konfirmasi Pesanan";
    return "Lanjutkan";
  };

  // Check if can proceed
  const getCanProceed = () => {
    if (currentStep === "tables") return canProceedToMenu();
    if (currentStep === "menu") return canProceedToCustomer();
    if (currentStep === "customer") return canProceedToPayment();
    if (currentStep === "payment") return canConfirmOrder();
    return false;
  };

  // Error handling
  if (tablesError) {
    return (
      <ErrorDisplay
        error={tablesError}
        variant="fullpage"
        onRetry={() => window.location.reload()}
      />
    );
  }

  if (menuError) {
    return (
      <ErrorDisplay
        error={menuError}
        variant="fullpage"
        onRetry={() => window.location.reload()}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-4 sm:px-6 py-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push("/staff/dashboard")}
              className="p-2 hover:bg-orange-100 rounded-lg transition-colors text-gray-500 hover:text-gray-700"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <Image
              src="/logo/wulflogo.png"
              alt="Wulf Logo"
              width={48}
              height={48}
              className="object-contain"
              priority
            />
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
                Cashier
              </h1>
              <p className="text-xs sm:text-sm text-gray-600">
                Proses pesanan walk-in
              </p>
            </div>
          </div>

          {/* Progress Steps - Desktop */}
          <div className="hidden sm:flex items-center gap-4">
            {steps.map((step, index) => {
              const isCompleted = index < stepIndex;
              const isCurrent = currentStep === step;

              return (
                <div key={step} className="flex items-center gap-2">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all ${
                      isCurrent
                        ? "bg-[#c17f54] text-white scale-110"
                        : isCompleted
                        ? "bg-[#c17f54] text-white"
                        : "bg-gray-200 text-gray-600"
                    }`}
                  >
                    {isCompleted ? (
                      <CheckCircle className="w-4 h-4" />
                    ) : (
                      index + 1
                    )}
                  </div>
                  <span
                    className={`text-sm font-medium capitalize ${
                      isCurrent ? "text-[#b57049]" : "text-gray-600"
                    }`}
                  >
                    {step}
                  </span>
                  {index < steps.length - 1 && (
                    <div
                      className={`w-8 h-0.5 mx-2 ${
                        index < stepIndex ? "bg-[#c17f54]" : "bg-gray-300"
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Progress Bar - Mobile */}
          <div className="sm:hidden w-full">
            <div className="flex justify-between text-xs text-gray-600 mb-2">
              <span>Step {stepIndex + 1} of 4</span>
              <span className="font-medium capitalize">{currentStep}</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-[#c17f54] h-2 rounded-full transition-all duration-300"
                style={{
                  width: `${((stepIndex + 1) / 4) * 100}%`,
                }}
              />
            </div>
          </div>

          {/* Socket Status */}
          {!isConnected && (
            <div className="text-xs text-red-600 font-medium">
              Tidak terhubung ke server
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 sm:px-6 py-6 md:py-8">
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 md:gap-8">
          {/* Left Content - Steps */}
          <div className="xl:col-span-2 space-y-6">
            {currentStep === "tables" && (
              <TableSelector
                tables={tablesData?.data || []}
                selectedTables={selectedTables}
                onTableSelect={setSelectedTables}
                maxSelection={4}
                isLoading={isLoadingTables}
              />
            )}

            {currentStep === "menu" && (
              <MenuSelector
                menuItems={menuItemsWithCategory}
                cartItems={cartItems}
                onAddItem={addCartItem}
                onUpdateQuantity={updateCartItemQuantity}
                onUpdateNote={updateCartItemNote}
                categories={categories}
                isLoading={isLoadingMenu}
              />
            )}

            {currentStep === "customer" && (
              <CustomerInfoForm
                customerName={customerName}
                customerPhone={customerPhone}
                notes={notes}
                onCustomerNameChange={(value) =>
                  setCustomerInfo(value, customerPhone, notes)
                }
                onCustomerPhoneChange={(value) =>
                  setCustomerInfo(customerName, value, notes)
                }
                onNotesChange={(value) =>
                  setCustomerInfo(customerName, customerPhone, value)
                }
              />
            )}

            {currentStep === "payment" && (
              <PaymentMethodSelector
                selectedMethod={paymentMethod}
                onMethodSelect={setPaymentMethod}
              />
            )}
          </div>

          {/* Right Sidebar - Order Summary */}
          <div className="space-y-6">
            <OrderSummaryCard
              currentStep={currentStep}
              selectedTables={selectedTables}
              cartItems={cartItems}
              customerName={customerName}
              paymentMethod={paymentMethod}
              totalAmount={getTotalAmount()}
              onContinue={handleContinue}
              onBack={currentStep !== "tables" ? handleBack : undefined}
              canProceed={getCanProceed()}
              continueLabel={getContinueLabel()}
              isProcessing={createOrderMutation.isPending}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
