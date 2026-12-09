"use client";
import { ServiceOrderForm } from "./service-order-form";
export function PillowForm(props: { unitPrice: number; demo?: "success" | "error"; hasActiveRequest?: boolean }) { return <ServiceOrderForm {...props} slug="pillow" pricingMode="fixed" />; }
