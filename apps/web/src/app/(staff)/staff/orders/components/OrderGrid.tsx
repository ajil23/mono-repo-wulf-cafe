"use client";

import { Order } from "@wulfcafe/shared";
import OrderCard from "./OrderCard";
import { Grid3x3 } from "lucide-react";

interface OrderGridProps {
  orders: Order[];
  onOrderClick: (order: Order) => void;
}

export default function OrderGrid({ orders, onOrderClick }: OrderGridProps) {
  if (orders.length === 0) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <div className="inline-block p-4 bg-gray-100 rounded-full mb-3">
            <Grid3x3 className="w-8 h-8 text-gray-400" />
          </div>
          <p className="text-gray-600">No orders found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {orders.map((order) => (
          <OrderCard
            key={order.id}
            order={order}
            onClick={() => onOrderClick(order)}
          />
        ))}
      </div>
    </div>
  );
}
