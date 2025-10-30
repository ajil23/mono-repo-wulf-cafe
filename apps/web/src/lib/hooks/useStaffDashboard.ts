"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { orderApi } from "../api/order.api";
import { paymentApi } from "../api/payment.api";
import { useFloorTables } from "./useTables";
import { kitchenApi } from "../api/kitchen.api";
import { PaymentStatus } from "@wulfcafe/shared";

export interface StaffDashboardStats {
  activeOrders: number;
  totalTables: number;
  availableTables: number;
  occupiedTables: number;
  reservedTables: number;
  preparingTickets: number;
  readyTickets: number;
  todayRevenue: number;
  revenueGrowth: number;
}

export function useStaffDashboard() {
  // === ORDERS ===
  const { data: preparingOrders, isLoading: preparingLoading } = useQuery({
    queryKey: ["orders", "dashboard-preparing"],
    queryFn: () =>
      orderApi.getOrdersWithFilters({
        status: "PREPARING",
        page: 1,
        limit: 1,
      }),
    staleTime: 0,
    refetchOnMount: true,
  });

  const { data: readyOrders, isLoading: readyLoading } = useQuery({
    queryKey: ["orders", "dashboard-ready"],
    queryFn: () =>
      orderApi.getOrdersWithFilters({
        status: "READY",
        page: 1,
        limit: 1,
      }),
    staleTime: 0,
    refetchOnMount: true,
  });

  // === TABLES ===
  const {
    data: tablesData,
    isLoading: tablesLoading,
    error: tablesError,
  } = useFloorTables({
    limit: 100,
  });

  // === KITCHEN ===
  const { data: kitchenData, isLoading: kitchenLoading } = useQuery({
    queryKey: ["kitchen", "dashboard-stats"],
    queryFn: () => kitchenApi.getKitchenDashboard(),
    staleTime: 0,
    refetchOnMount: true,
  });

  // === REVENUE ===
  // today range (UTC)
  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setUTCHours(23, 59, 59, 999);

  // yesterday range (UTC)
  const yesterdayStart = new Date(todayStart);
  yesterdayStart.setUTCDate(todayStart.getUTCDate() - 1);
  const yesterdayEnd = new Date(todayEnd);
  yesterdayEnd.setUTCDate(todayEnd.getUTCDate() - 1);

  // fetch payments
  const { data: todayPayments } = useQuery({
    queryKey: ["payments", "today-revenue"],
    queryFn: () =>
      paymentApi.getPaymentsWithFilters({
        status: PaymentStatus.SUCCESS,
        dateFrom: todayStart.toISOString(),
        dateTo: todayEnd.toISOString(),
        page: 1,
        limit: 1000,
      }),
    refetchOnMount: true,
  });

  const { data: yesterdayPayments } = useQuery({
    queryKey: ["payments", "yesterday-revenue"],
    queryFn: () =>
      paymentApi.getPaymentsWithFilters({
        status: PaymentStatus.SUCCESS,
        dateFrom: yesterdayStart.toISOString(),
        dateTo: yesterdayEnd.toISOString(),
        page: 1,
        limit: 1000,
      }),
    refetchOnMount: true,
  });

  // === STATS ===
  const stats: StaffDashboardStats = useMemo(() => {
    const tables = tablesData?.data || [];
    const activeOrdersCount =
      (preparingOrders?.total || 0) + (readyOrders?.total || 0);

    const todayRevenue =
      todayPayments?.data
        ?.filter((p) => p.orderId)
        .reduce((sum, p) => sum + Number(p.amount), 0) || 0;

    const yesterdayRevenue =
      yesterdayPayments?.data
        ?.filter((p) => p.orderId)
        .reduce((sum, p) => sum + Number(p.amount), 0) || 0;

    const revenueGrowth =
      yesterdayRevenue === 0
        ? todayRevenue > 0
          ? 100
          : 0
        : ((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100;

    return {
      activeOrders: activeOrdersCount,
      totalTables: tablesData?.total || 0,
      availableTables:
        tables.filter((t) => t.status === "AVAILABLE").length || 0,
      occupiedTables: tables.filter((t) => t.status === "OCCUPIED").length || 0,
      reservedTables: tables.filter((t) => t.status === "RESERVED").length || 0,
      preparingTickets: kitchenData?.preparingTickets?.length || 0,
      readyTickets: kitchenData?.readyTickets?.length || 0,
      todayRevenue,
      revenueGrowth,
    };
  }, [
    preparingOrders,
    readyOrders,
    tablesData,
    kitchenData,
    todayPayments,
    yesterdayPayments,
  ]);

  const isLoading =
    preparingLoading || readyLoading || tablesLoading || kitchenLoading;

  return {
    stats,
    isLoading,
    error: tablesError,
  };
}
