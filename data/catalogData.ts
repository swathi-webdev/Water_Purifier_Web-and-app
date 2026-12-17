/**
 * AquaPure Catalog & UI Preview Data
 *
 * Provides the 7 core product categories, 54 realistic water purifier products,
 * promotional banners, service types, and sample orders/notifications for Stage 1.
 * In Stage 2 and Stage 3, products and orders will be loaded from Cloud Firestore.
 */

import type { ImageSourcePropType } from "react-native";

import {
  resolveProductImage,
  resolveProductImageKey,
  type ProductImageKey,
} from "../constants/productImages";

export type ProductCategoryName =
  | "RO Water Purifiers"
  | "UV Water Purifiers"
  | "Water Dispensers"
  | "Water Pumps"
  | "RO Membranes"
  | "Filter Cartridges"
  | "Spare Parts";

export interface Product {
  id: string;
  name: string;
  category: ProductCategoryName;
  description: string;
  price: number;
  wholesalePrice: number;
  stock: number;
  // Remote Cloudinary HTTPS URL (populated in Stage 7); localImage + imageKey store the local asset.
  imageUrl: string;
  imageKey?: ProductImageKey;
  localImage?: ImageSourcePropType;
  isActive: boolean;
  isFeatured?: boolean;
  isPopular?: boolean;
  isRecentlyAdded?: boolean;
  warranty: string;
  specifications: string[];
}

export interface CategoryItem {
  id: string;
  name: ProductCategoryName;
  shortLabel: string;
  iconName: string;
  tintColor: string;
  description: string;
}

export interface PromotionalBanner {
  id: string;
  title: string;
  subtitle: string;
  badgeText: string;
  backgroundColor: string;
  targetCategory?: ProductCategoryName;
}

export interface SampleOrder {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: "Pending" | "Confirmed" | "Processing" | "Shipped" | "Delivered" | "Cancelled";
  paymentStatus: "Paid" | "Pending";
  totalAmount: number;
  itemCount: number;
  primaryProductName: string;
  deliveryCity: string;
}

export interface SampleNotification {
  id: string;
  type: "Order confirmation" | "Order updates" | "Service updates" | "Promotional notifications";
  title: string;
  message: string;
  timestamp: string;
  isRead: boolean;
}

export const PRODUCT_CATEGORIES: CategoryItem[] = [
  {
    id: "cat-ro",
    name: "RO Water Purifiers",
    shortLabel: "RO Purifiers",
    iconName: "water-outline",
    tintColor: "#087E8B",
    description: "Multi-stage reverse osmosis purifiers for hard & borewell water",
  },
  {
    id: "cat-uv",
    name: "UV Water Purifiers",
    shortLabel: "UV Purifiers",
    iconName: "sunny-outline",
    tintColor: "#0284C7",
    description: "UV + UF disinfection for low-TDS municipal water",
  },
  {
    id: "cat-dispensers",
    name: "Water Dispensers",
    shortLabel: "Dispensers",
    iconName: "cube-outline",
    tintColor: "#0D9488",
    description: "Hot, cold, and normal water dispensers for homes & offices",
  },
  {
    id: "cat-pumps",
    name: "Water Pumps",
    shortLabel: "Water Pumps",
    iconName: "speedometer-outline",
    tintColor: "#2563EB",
    description: "High-pressure RO booster pumps and commercial feed pumps",
  },
  {
    id: "cat-membranes",
    name: "RO Membranes",
    shortLabel: "RO Membranes",
    iconName: "layers-outline",
    tintColor: "#0F766E",
    description: "High-TDS thin-film composite RO membranes (75 to 400 GPD)",
  },
  {
    id: "cat-cartridges",
    name: "Filter Cartridges",
    shortLabel: "Cartridges",
    iconName: "funnel-outline",
    tintColor: "#0369A1",
    description: "Sediment, pre-carbon, post-carbon, alkaline & mineral filters",
  },
  {
    id: "cat-spares",
    name: "Spare Parts",
    shortLabel: "Spare Parts",
    iconName: "construct-outline",
    tintColor: "#475569",
    description: "SMPS adapters, solenoid valves, UV lamps, tubing & TDS meters",
  },
];

export const PROMOTIONAL_BANNERS: PromotionalBanner[] = [
  {
    id: "banner-1",
    title: "Monsoon Pure Water Offer",
    subtitle: "Free installation + 1-year pre-filter kit on all AquaPure RO systems.",
    badgeText: "SAVE UP TO 20%",
    backgroundColor: "#087E8B",
    targetCategory: "RO Water Purifiers",
  },
  {
    id: "banner-2",
    title: "Annual Maintenance & Filter Kits",
    subtitle: "Keep TDS balanced with genuine AquaPure cartridges & RO membranes.",
    badgeText: "GENUINE SPARES",
    backgroundColor: "#0F766E",
    targetCategory: "Filter Cartridges",
  },
  {
    id: "banner-3",
    title: "Office & Commercial Dispensers",
    subtitle: "Hot, cold & normal stainless steel dispensers ready for fast dispatch.",
    badgeText: "COMMERCIAL GRADE",
    backgroundColor: "#0284C7",
    targetCategory: "Water Dispensers",
  },
];

export const SERVICE_TYPES: string[] = [
  "Installation",
  "General servicing",
  "Filter replacement",
  "Repair",
  "Maintenance",
];

// 54 realistic AquaPure products across all 7 required categories.
const RAW_CATALOG_PRODUCTS: Product[] = [
  {
    id: "prod-ro-01",
    name: "AquaPure Crest Pro 12L RO+UV+UF+TDS",
    category: "RO Water Purifiers",
    description:
      "7-stage purification with smart TDS controller, UV LED in-tank sterilization, and detachable 12-liter food-grade storage tank suitable for borewell and tanker water.",
    price: 14990,
    wholesalePrice: 11200,
    stock: 24,
    imageUrl: "",
    isActive: true,
    isFeatured: true,
    isPopular: true,
    warranty: "1 Year Comprehensive + 2 Years Free Service",
    specifications: [
      "Tank Capacity: 12 Liters",
      "Purification Stages: 7 Stages (RO + UV + UF + TDS)",
      "Max Input TDS: Up to 2000 ppm",
      "Power Consumption: 45W",
    ],
  },
  {
    id: "prod-ro-02",
    name: "AquaPure Alkaline Mineralizer 10L RO",
    category: "RO Water Purifiers",
    description:
      "Balances drinking water pH between 7.5 and 8.5 while replenishing calcium and magnesium minerals after reverse osmosis filtration.",
    price: 13490,
    wholesalePrice: 10100,
    stock: 18,
    imageUrl: "",
    isActive: true,
    isFeatured: true,
    isRecentlyAdded: true,
    warranty: "1 Year Onsite Warranty",
    specifications: [
      "Tank Capacity: 10 Liters",
      "Purification Stages: 8 Stages with Alkaline Cartridge",
      "Purification Rate: 15 Liters/Hour",
      "Body Material: ABS Food-Grade",
    ],
  },
  {
    id: "prod-ro-03",
    name: "AquaPure CopperGuard 10L RO+UV+Copper",
    category: "RO Water Purifiers",
    description:
      "Infuses active copper ions into purified water for immunity support along with dual RO+UV protection for municipal and borewell supply.",
    price: 15990,
    wholesalePrice: 12000,
    stock: 14,
    imageUrl: "",
    isActive: true,
    isFeatured: true,
    isPopular: true,
    warranty: "1 Year Comprehensive",
    specifications: [
      "Tank Capacity: 10 Liters",
      "Active Copper Infusion: Yes",
      "Max Input TDS: 2000 ppm",
      "Mounting: Wall Mount / Countertop",
    ],
  },
  {
    id: "prod-ro-04",
    name: "AquaPure UnderSink Compact 8L RO",
    category: "RO Water Purifiers",
    description:
      "Space-saving under-the-counter RO purifier with pressurized hydro-pneumatic tank and dedicated brushed-steel kitchen faucet.",
    price: 16490,
    wholesalePrice: 12400,
    stock: 9,
    imageUrl: "",
    isActive: true,
    isRecentlyAdded: true,
    warranty: "1 Year Comprehensive",
    specifications: [
      "Tank Capacity: 8 Liters Pressurized",
      "Placement: Under Kitchen Sink",
      "Faucet Included: Stainless Steel",
      "Output Flow: 12 Liters/Hour",
    ],
  },
  {
    id: "prod-ro-05",
    name: "AquaPure EcoLite 9L RO+UF Purifier",
    category: "RO Water Purifiers",
    description:
      "Affordable everyday RO+UF purifier engineered for small families needing dependable dissolved-salt and bacteria removal.",
    price: 8990,
    wholesalePrice: 6700,
    stock: 35,
    imageUrl: "",
    isActive: true,
    isPopular: true,
    warranty: "1 Year Standard Warranty",
    specifications: [
      "Tank Capacity: 9 Liters",
      "Stages: 5 Stages (Sediment, Carbon, RO, UF, Post-Carbon)",
      "Purification Rate: 12 Liters/Hour",
      "Booster Pump: 75 GPD",
    ],
  },
  {
    id: "prod-ro-06",
    name: "AquaPure SmartSense Digital Display RO",
    category: "RO Water Purifiers",
    description:
      "Features a front digital panel displaying real-time input/output TDS, filter life alerts, and tank-full indicator.",
    price: 18490,
    wholesalePrice: 13900,
    stock: 11,
    imageUrl: "",
    isActive: true,
    isFeatured: true,
    isRecentlyAdded: true,
    warranty: "2 Years Comprehensive",
    specifications: [
      "Tank Capacity: 11 Liters",
      "Display: Live TDS & Filter Alert LED",
      "Stages: 7 Stages RO+UV+UF+Mineral",
      "Auto-Flush: Smart Membrane Flush",
    ],
  },
  {
    id: "prod-ro-07",
    name: "AquaPure Commercial 25 LPH RO Plant",
    category: "RO Water Purifiers",
    description:
      "Heavy-duty 25 liters-per-hour open-skid RO purifier built for offices, clinics, cafes, and small schools.",
    price: 24500,
    wholesalePrice: 18500,
    stock: 7,
    imageUrl: "",
    isActive: true,
    warranty: "1 Year Commercial Warranty",
    specifications: [
      "Capacity: 25 Liters/Hour",
      "Membranes: Dual 100 GPD RO Membranes",
      "Frame: Powder-Coated Stainless Skid",
      "Pump: 300 GPD Heavy Duty",
    ],
  },
  {
    id: "prod-ro-08",
    name: "AquaPure Commercial 50 LPH RO System",
    category: "RO Water Purifiers",
    description:
      "High-output 50 LPH commercial reverse osmosis system with dual 20-inch jumbo pre-filters and pressure gauges.",
    price: 36900,
    wholesalePrice: 28500,
    stock: 4,
    imageUrl: "",
    isActive: true,
    warranty: "1 Year Commercial Warranty",
    specifications: [
      "Capacity: 50 Liters/Hour",
      "Pre-Filtration: Dual 20-inch Jumbo Housings",
      "Recovery Rate: Up to 45%",
      "Flow Meters: Raw & Pure Rotameters",
    ],
  },
  {
    id: "prod-ro-09",
    name: "AquaPure ZeroWastage High-Recovery RO",
    category: "RO Water Purifiers",
    description:
      "High-recovery RO purifier delivering up to 60% pure water recovery, reducing reject water wastage in water-scarce homes.",
    price: 17200,
    wholesalePrice: 12900,
    stock: 15,
    imageUrl: "",
    isActive: true,
    isPopular: true,
    warranty: "1 Year Comprehensive",
    specifications: [
      "Tank Capacity: 10 Liters",
      "Water Recovery: Up to 60%",
      "Stages: 7 Stages",
      "TDS Support: Up to 1800 ppm",
    ],
  },
  {
    id: "prod-ro-10",
    name: "AquaPure Stainless Tank 10L RO+UV",
    category: "RO Water Purifiers",
    description:
      "Equipped with a surgical-grade SS-304 internal storage tank to eliminate plastic contact with purified drinking water.",
    price: 21900,
    wholesalePrice: 16800,
    stock: 6,
    imageUrl: "",
    isActive: true,
    isRecentlyAdded: true,
    warranty: "2 Years Tank & Electrical",
    specifications: [
      "Tank Material: 304 Food-Grade Stainless Steel",
      "Capacity: 10 Liters",
      "Purification: RO + UV + UF + Mineral",
      "Power: 50W",
    ],
  },
  {
    id: "prod-uv-01",
    name: "AquaPure Crystal UV+UF 7L Purifier",
    category: "UV Water Purifiers",
    description:
      "Compact wall-mounted UV + UF purifier ideal for municipal water with TDS below 250 ppm, retaining natural water minerals.",
    price: 7490,
    wholesalePrice: 5600,
    stock: 28,
    imageUrl: "",
    isActive: true,
    isFeatured: true,
    isPopular: true,
    warranty: "1 Year Onsite Warranty",
    specifications: [
      "Tank Capacity: 7 Liters",
      "Technology: 11W UV Lamp + Hollow Fiber UF",
      "Recommended Input TDS: Below 250 ppm",
      "Zero Water Wastage",
    ],
  },
  {
    id: "prod-uv-02",
    name: "AquaPure Stream Online UV Purifier",
    category: "UV Water Purifiers",
    description:
      "Tankless online UV water purifier for direct tap connection, offering instant bacteria and virus inactivation at 2 liters/min.",
    price: 5890,
    wholesalePrice: 4300,
    stock: 22,
    imageUrl: "",
    isActive: true,
    isPopular: true,
    warranty: "1 Year Warranty",
    specifications: [
      "Flow Rate: 2 Liters/Minute",
      "Storage: Tankless Online Flow",
      "UV Chamber: SS-304 Stainless Steel",
      "Stages: Sediment + Carbon + UV",
    ],
  },
  {
    id: "prod-uv-03",
    name: "AquaPure AquaShield UV+UF+Copper 8L",
    category: "UV Water Purifiers",
    description:
      "Combines multi-stage UV+UF purification with an active copper guard cartridge for municipal water households.",
    price: 8490,
    wholesalePrice: 6350,
    stock: 16,
    imageUrl: "",
    isActive: true,
    isRecentlyAdded: true,
    warranty: "1 Year Warranty",
    specifications: [
      "Tank Capacity: 8 Liters",
      "Copper Cartridge: Included",
      "UV Power: 11W Quartz Tube",
      "Body: Gloss White & Teal",
    ],
  },
  {
    id: "prod-uv-04",
    name: "AquaPure Gravity + UF Non-Electric 18L",
    category: "UV Water Purifiers",
    description:
      "Electricity-free UF membrane purifier with 18L capacity, perfect for areas with frequent power cuts or rental apartments.",
    price: 3490,
    wholesalePrice: 2550,
    stock: 40,
    imageUrl: "",
    isActive: true,
    warranty: "6 Months Warranty",
    specifications: [
      "Tank Capacity: 18 Liters (9L Raw + 9L Pure)",
      "Electricity Required: No",
      "Filter Life: 3000 Liters",
      "UF Pore Size: 0.01 Micron",
    ],
  },
  {
    id: "prod-uv-05",
    name: "AquaPure PureTap Under-Counter UV Pro",
    category: "UV Water Purifiers",
    description:
      "High-flow under-sink UV+Carbon purifier with failure buzzer alert that stops water flow if the UV lamp stops glowing.",
    price: 9290,
    wholesalePrice: 6950,
    stock: 12,
    imageUrl: "",
    isActive: true,
    warranty: "1 Year Warranty",
    specifications: [
      "Flow Rate: 2.5 LPM",
      "UV Safety Alert: Audio + Auto Shutoff",
      "Chamber: 304 Stainless Steel",
      "Cartridges: 10-inch Sediment & Carbon",
    ],
  },
  {
    id: "prod-uv-06",
    name: "AquaPure Stainless UV-LED Countertop 6L",
    category: "UV Water Purifiers",
    description:
      "Mercury-free UV-C LED purification unit with sleek countertop footprint and long-life 10,000-hour LED module.",
    price: 10490,
    wholesalePrice: 7900,
    stock: 10,
    imageUrl: "",
    isActive: true,
    isRecentlyAdded: true,
    warranty: "2 Years UV-LED Module Warranty",
    specifications: [
      "UV Source: Mercury-Free UV-C LED",
      "Tank Capacity: 6 Liters",
      "Power: 18W Low Energy",
      "Indicators: Touch Dispense & Status LED",
    ],
  },
  {
    id: "prod-uv-07",
    name: "AquaPure Commercial 60 LPH UV Sterilizer",
    category: "UV Water Purifiers",
    description:
      "Commercial dual-lamp stainless steel UV sterilizer for restaurants, bakeries, and bottled water stations.",
    price: 11800,
    wholesalePrice: 8900,
    stock: 8,
    imageUrl: "",
    isActive: true,
    warranty: "1 Year Commercial Warranty",
    specifications: [
      "Capacity: 60 Liters/Hour",
      "UV Lamps: Dual 16W Quartz Lamps",
      "Housing: SS-316 Food-Grade Steel",
      "Inlet/Outlet: 1/2 inch BSP",
    ],
  },
  {
    id: "prod-uv-08",
    name: "AquaPure MiniWall UV+Alkaline 7L",
    category: "UV Water Purifiers",
    description:
      "Compact UV purifier enriched with an inline alkaline mineral ball filter for balanced pH municipal drinking water.",
    price: 7990,
    wholesalePrice: 6000,
    stock: 19,
    imageUrl: "",
    isActive: true,
    warranty: "1 Year Warranty",
    specifications: [
      "Tank Capacity: 7 Liters",
      "Stages: Sediment, Carbon, UF, UV, Alkaline",
      "Input Pressure: 0.3 to 3.0 kg/cm2",
      "Zero Water Reject",
    ],
  },
  {
    id: "prod-disp-01",
    name: "AquaPure Arctic Hot & Cold Floor Dispenser",
    category: "Water Dispensers",
    description:
      "Standing top-loading water dispenser with 3 taps (Hot, Normal, Cold), child-safety hot water lock, and bottom storage cabinet.",
    price: 9800,
    wholesalePrice: 7400,
    stock: 14,
    imageUrl: "",
    isActive: true,
    isFeatured: true,
    isPopular: true,
    warranty: "1 Year Compressor Warranty",
    specifications: [
      "Taps: Hot (90°C), Normal, Cold (8°C)",
      "Cooling Capacity: 3 Liters/Hour",
      "Heating Capacity: 5 Liters/Hour",
      "Storage Cabinet: 18L Bottom Cabinet",
    ],
  },
  {
    id: "prod-disp-02",
    name: "AquaPure Bottom-Load Pro Dispenser",
    category: "Water Dispensers",
    description:
      "Ergonomic bottom-loading dispenser hides the 20L water bottle inside a lower bay—no heavy lifting required.",
    price: 13900,
    wholesalePrice: 10500,
    stock: 9,
    imageUrl: "",
    isActive: true,
    isFeatured: true,
    isRecentlyAdded: true,
    warranty: "1 Year Comprehensive",
    specifications: [
      "Loading Style: Concealed Bottom Load",
      "Taps: Hot, Ambient, Chilled",
      "Child Lock: Yes on Hot Tap",
      "Empty Bottle Indicator: LED Alert",
    ],
  },
  {
    id: "prod-disp-03",
    name: "AquaPure TableTop Compact Dispenser",
    category: "Water Dispensers",
    description:
      "Compact countertop hot and cold water dispenser ideal for small offices, studio kitchens, and clinic reception desks.",
    price: 6990,
    wholesalePrice: 5250,
    stock: 20,
    imageUrl: "",
    isActive: true,
    isPopular: true,
    warranty: "1 Year Warranty",
    specifications: [
      "Type: Countertop Dispenser",
      "Taps: Hot & Cold",
      "Cold Tank: 3.2 Liters SS-304",
      "Cooling Power: 85W Compressor",
    ],
  },
  {
    id: "prod-disp-04",
    name: "AquaPure Built-In RO Cooling Dispenser",
    category: "Water Dispensers",
    description:
      "All-in-one floor-standing purifier and chiller with integrated 5-stage RO purification—no 20L jars needed.",
    price: 26500,
    wholesalePrice: 20400,
    stock: 5,
    imageUrl: "",
    isActive: true,
    warranty: "1 Year Comprehensive",
    specifications: [
      "Purification: Built-in 50 GPD RO + UV",
      "Taps: Hot, Normal, Cold",
      "Internal Tanks: 8L Cold + 2L Hot",
      "Direct Plumbing: 1/4 inch RO Inlet",
    ],
  },
  {
    id: "prod-disp-05",
    name: "AquaPure Office Cooling Cabinet Dispenser",
    category: "Water Dispensers",
    description:
      "Floor-standing dispenser featuring a 16-liter refrigerated mini-cooler compartment underneath for beverages and milk.",
    price: 11400,
    wholesalePrice: 8650,
    stock: 11,
    imageUrl: "",
    isActive: true,
    warranty: "1 Year Compressor Warranty",
    specifications: [
      "Lower Compartment: 16L Refrigerated Cabinet",
      "Taps: 3 (Hot, Normal, Cold)",
      "Refrigerant: Eco R134a",
      "Body: Rust-proof ABS & Steel Side Panels",
    ],
  },
  {
    id: "prod-disp-06",
    name: "AquaPure SS-304 School Drinking Cooler 40L",
    category: "Water Dispensers",
    description:
      "Heavy-duty stainless steel 40L dual-tap drinking water cooler designed for schools, factories, and public corridors.",
    price: 28900,
    wholesalePrice: 22800,
    stock: 4,
    imageUrl: "",
    isActive: true,
    warranty: "1 Year Onsite Warranty",
    specifications: [
      "Storage Tank: 40 Liters SS-304",
      "Cooling Rate: 20 Liters/Hour",
      "Taps: 2 Heavy Brass Chrome Faucets",
      "Body: Full Stainless Steel",
    ],
  },
  {
    id: "prod-disp-07",
    name: "AquaPure Mini USB Rechargeable Bottle Pump",
    category: "Water Dispensers",
    description:
      "Portable one-touch automatic water dispenser pump that fits standard 20L water jars with USB-C charging.",
    price: 590,
    wholesalePrice: 380,
    stock: 75,
    imageUrl: "",
    isActive: true,
    isRecentlyAdded: true,
    warranty: "6 Months Replacement",
    specifications: [
      "Battery: 1200 mAh Rechargeable",
      "Compatibility: Standard 20L Cans",
      "Spout: Food-Grade SS-304",
      "Charge Port: USB Type-C",
    ],
  },
  {
    id: "prod-pump-01",
    name: "AquaPure 100 GPD RO Booster Pump (24V DC)",
    category: "Water Pumps",
    description:
      "Low-noise copper-winding 24V DC diaphragm booster pump delivering steady 125 PSI operating pressure for domestic RO purifiers.",
    price: 1650,
    wholesalePrice: 1150,
    stock: 50,
    imageUrl: "",
    isActive: true,
    isFeatured: true,
    isPopular: true,
    warranty: "6 Months Replacement Warranty",
    specifications: [
      "Capacity: 100 GPD",
      "Voltage: 24V DC",
      "Working Pressure: 80 - 125 PSI",
      "Inlet/Outlet: 3/8 inch NPT",
    ],
  },
  {
    id: "prod-pump-02",
    name: "AquaPure 75 GPD Standard RO Booster Pump",
    category: "Water Pumps",
    description:
      "Reliable 75 GPD domestic RO booster pump suitable for 50 to 80 GPD membranes with anti-vibration rubber mounting base.",
    price: 1390,
    wholesalePrice: 980,
    stock: 60,
    imageUrl: "",
    isActive: true,
    warranty: "6 Months Warranty",
    specifications: [
      "Capacity: 75 GPD",
      "Voltage: 24V DC (1.2A)",
      "Self-Priming: Up to 2 meters",
      "Noise Level: < 45 dB",
    ],
  },
  {
    id: "prod-pump-03",
    name: "AquaPure 300 GPD Commercial Booster Pump",
    category: "Water Pumps",
    description:
      "Heavy-duty 300 GPD commercial diaphragm pump built for 25 LPH and 50 LPH RO plants requiring continuous duty cycles.",
    price: 3850,
    wholesalePrice: 2800,
    stock: 22,
    imageUrl: "",
    isActive: true,
    isPopular: true,
    warranty: "6 Months Commercial Warranty",
    specifications: [
      "Capacity: 300 GPD",
      "Voltage: 24V / 36V DC",
      "Max Pressure: 130 PSI",
      "Flow Rate: 2.2 LPM",
    ],
  },
  {
    id: "prod-pump-04",
    name: "AquaPure 400 GPD High-Flow RO Pump",
    category: "Water Pumps",
    description:
      "High-flow 400 GPD booster pump engineered for tankless under-sink RO purifiers and commercial water vending kiosks.",
    price: 4490,
    wholesalePrice: 3300,
    stock: 15,
    imageUrl: "",
    isActive: true,
    isRecentlyAdded: true,
    warranty: "6 Months Warranty",
    specifications: [
      "Capacity: 400 GPD",
      "Voltage: 24V DC (3.5A)",
      "Ports: 3/8 inch Quick-Connect",
      "Head: Heavy Cast Alloy",
    ],
  },
  {
    id: "prod-pump-05",
    name: "AquaPure Brass Rotary Vane Pump 100 LPH",
    category: "Water Pumps",
    description:
      "Precision brass rotary vane pump with external motor clamp for 50 to 100 LPH commercial reverse osmosis plants.",
    price: 5900,
    wholesalePrice: 4400,
    stock: 9,
    imageUrl: "",
    isActive: true,
    warranty: "1 Year Warranty",
    specifications: [
      "Flow Rate: 100 LPH",
      "Body: Lead-Free Brass",
      "Max Pressure: 200 PSI",
      "Built-in Bypass Valve: Yes",
    ],
  },
  {
    id: "prod-pump-06",
    name: "AquaPure 0.5 HP Raw Water Feed Pump",
    category: "Water Pumps",
    description:
      "Centrifugal monoblock feed pump for pressurizing raw water into multi-media sand/carbon vessels and commercial RO skids.",
    price: 4200,
    wholesalePrice: 3150,
    stock: 12,
    imageUrl: "",
    isActive: true,
    warranty: "1 Year Motor Warranty",
    specifications: [
      "Power: 0.5 HP (230V AC)",
      "Winding: 100% Copper",
      "Head Range: 6 to 28 Meters",
      "Thermal Overload Protector: Yes",
    ],
  },
  {
    id: "prod-pump-07",
    name: "AquaPure Silent 120 GPD Diaphragm Pump",
    category: "Water Pumps",
    description:
      "Ultra-quiet next-gen 120 GPD booster pump with thermal cut-off protection and universal 1/4 inch push-fit elbow fittings.",
    price: 1950,
    wholesalePrice: 1380,
    stock: 30,
    imageUrl: "",
    isActive: true,
    warranty: "6 Months Warranty",
    specifications: [
      "Capacity: 120 GPD",
      "Voltage: 24V DC",
      "Open Flow: 1.5 LPM",
      "Includes: 2x 1/4 inch Elbow Fittings",
    ],
  },
  {
    id: "prod-mem-01",
    name: "AquaPure 80 GPD High-TDS RO Membrane",
    category: "RO Membranes",
    description:
      "13-layer spiral-wound thin-film composite (TFC) membrane offering 96% salt rejection for water TDS up to 2000 ppm.",
    price: 1450,
    wholesalePrice: 890,
    stock: 65,
    imageUrl: "",
    isActive: true,
    isFeatured: true,
    isPopular: true,
    warranty: "Performance Tested",
    specifications: [
      "Capacity: 80 GPD (12-15 LPH)",
      "Size: Standard 1812 (11.75 x 1.8 inch)",
      "Salt Rejection: 96%",
      "Operating TDS: Up to 2000 ppm",
    ],
  },
  {
    id: "prod-mem-02",
    name: "AquaPure 100 GPD Heavy-Duty RO Membrane",
    category: "RO Membranes",
    description:
      "Fast-purification 100 GPD RO membrane designed for larger families and high-turbidity borewell water sources.",
    price: 1690,
    wholesalePrice: 1050,
    stock: 48,
    imageUrl: "",
    isActive: true,
    isPopular: true,
    warranty: "Performance Tested",
    specifications: [
      "Capacity: 100 GPD (15-18 LPH)",
      "Element Type: 1812 Dry Membrane",
      "Salt Rejection: 95.5%",
      "Pore Size: 0.0001 Micron",
    ],
  },
  {
    id: "prod-mem-03",
    name: "AquaPure 75 GPD Economy RO Membrane",
    category: "RO Membranes",
    description:
      "Dependable 75 GPD reverse osmosis membrane element compatible with all standard domestic 1812 membrane housings.",
    price: 1150,
    wholesalePrice: 720,
    stock: 80,
    imageUrl: "",
    isActive: true,
    warranty: "Performance Tested",
    specifications: [
      "Capacity: 75 GPD",
      "Compatibility: Universal Domestic RO",
      "Max Temperature: 45°C",
      "Recommended FR: 450 ml/min",
    ],
  },
  {
    id: "prod-mem-04",
    name: "AquaPure 300 GPD Commercial RO Membrane",
    category: "RO Membranes",
    description:
      "High-output 3012 commercial membrane element producing up to 50 liters per hour for offices and commercial dispensers.",
    price: 3400,
    wholesalePrice: 2350,
    stock: 20,
    imageUrl: "",
    isActive: true,
    warranty: "Commercial Grade",
    specifications: [
      "Capacity: 300 GPD",
      "Size: 3012 Commercial Housing",
      "Salt Rejection: 96%",
      "Working Pressure: 100 PSI",
    ],
  },
  {
    id: "prod-mem-05",
    name: "AquaPure 400 GPD Tankless RO Membrane",
    category: "RO Membranes",
    description:
      "Ultra-high-flow 3013 RO membrane engineered for tankless direct-flow residential and cafe RO systems.",
    price: 4200,
    wholesalePrice: 2950,
    stock: 14,
    imageUrl: "",
    isActive: true,
    isRecentlyAdded: true,
    warranty: "Commercial Grade",
    specifications: [
      "Capacity: 400 GPD",
      "Size: 3013 Element",
      "Flow Rate: ~1.0 LPM Pure",
      "Max Input TDS: 1500 ppm",
    ],
  },
  {
    id: "prod-mem-06",
    name: "AquaPure 4040 Brackish Water Membrane",
    category: "RO Membranes",
    description:
      "Industrial 4x40 inch FRP-wrapped RO membrane element for 250 LPH to 1000 LPH commercial water treatment plants.",
    price: 11500,
    wholesalePrice: 8600,
    stock: 6,
    imageUrl: "",
    isActive: true,
    warranty: "Industrial Grade",
    specifications: [
      "Size: 4040 (4 x 40 inch)",
      "Output: 2400 GPD Nominal",
      "Salt Rejection: 99.2%",
      "Max Operating Pressure: 225 PSI",
    ],
  },
  {
    id: "prod-mem-07",
    name: "AquaPure Ultra-Low Pressure 100 GPD Membrane",
    category: "RO Membranes",
    description:
      "Operates efficiently even at 50–65 PSI input pressure, reducing strain on booster pumps and improving water recovery.",
    price: 1890,
    wholesalePrice: 1220,
    stock: 26,
    imageUrl: "",
    isActive: true,
    isRecentlyAdded: true,
    warranty: "Performance Tested",
    specifications: [
      "Capacity: 100 GPD",
      "Test Pressure: 65 PSI",
      "Recovery: High-Efficiency Sheet",
      "Size: Standard 1812",
    ],
  },
  {
    id: "prod-cart-01",
    name: "AquaPure 10-inch Spun PP Sediment Filter (Set of 2)",
    category: "Filter Cartridges",
    description:
      "5-micron multi-density polypropylene spun pre-filter cartridges that trap mud, rust, sand, and suspended dust before entering the purifier.",
    price: 380,
    wholesalePrice: 190,
    stock: 120,
    imageUrl: "",
    isActive: true,
    isPopular: true,
    warranty: "Consumable Item",
    specifications: [
      "Micron Rating: 5 Micron",
      "Length: Standard 10 inch",
      "Pack Size: 2 Cartridges",
      "Change Interval: Every 3-6 Months",
    ],
  },
  {
    id: "prod-cart-02",
    name: "AquaPure Inline Sediment Filter (8-inch Push-Fit)",
    category: "Filter Cartridges",
    description:
      "Sealed inline 5-micron sediment cartridge with quick-connect push fittings for leak-free internal purifier replacement.",
    price: 340,
    wholesalePrice: 175,
    stock: 90,
    imageUrl: "",
    isActive: true,
    warranty: "Consumable Item",
    specifications: [
      "Size: 8-inch Inline",
      "Connector: 1/4 inch Push-Fit",
      "Filter Media: Melt-Blown PP",
      "Service Life: 6000 Liters",
    ],
  },
  {
    id: "prod-cart-03",
    name: "AquaPure Pre-Carbon Activated Coconut Shell Filter",
    category: "Filter Cartridges",
    description:
      "High-iodine coconut-shell activated carbon inline filter that removes chlorine, pesticides, bad odor, and organic compounds.",
    price: 450,
    wholesalePrice: 240,
    stock: 85,
    imageUrl: "",
    isActive: true,
    isPopular: true,
    warranty: "Consumable Item",
    specifications: [
      "Media: 1100 IV Coconut Shell Carbon",
      "Size: 8-inch Inline",
      "Chlorine Removal: > 98%",
      "Life: 6000 Liters / 12 Months",
    ],
  },
  {
    id: "prod-cart-04",
    name: "AquaPure Post-Carbon Taste Enhancer Cartridge",
    category: "Filter Cartridges",
    description:
      "Polishes purified RO water right before the storage tank to deliver crisp, sweet-tasting drinking water.",
    price: 420,
    wholesalePrice: 220,
    stock: 72,
    imageUrl: "",
    isActive: true,
    warranty: "Consumable Item",
    specifications: [
      "Media: Silver-Impregnated Carbon",
      "Size: 8-inch Inline",
      "Ports: 1/4 inch Push-Fit",
      "Anti-Bacterial Protection: Yes",
    ],
  },
  {
    id: "prod-cart-05",
    name: "AquaPure Alkaline + Bio-Mineral Cartridge",
    category: "Filter Cartridges",
    description:
      "Restores essential alkaline minerals (Ca, Mg, K) and elevates water pH to 7.5–8.5 with natural ceramic mineral balls.",
    price: 790,
    wholesalePrice: 430,
    stock: 54,
    imageUrl: "",
    isActive: true,
    isFeatured: true,
    isPopular: true,
    warranty: "Consumable Item",
    specifications: [
      "pH Boost: 7.5 to 8.5",
      "ORP Reduction: Negative ORP",
      "Capacity: 6000 Liters",
      "Fitment: Universal 1/4 inch Inline",
    ],
  },
  {
    id: "prod-cart-06",
    name: "AquaPure Active Copper + Zinc Cartridge",
    category: "Filter Cartridges",
    description:
      "Adds beneficial copper and zinc trace elements into RO water, compatible with any domestic wall-mounted RO purifier.",
    price: 850,
    wholesalePrice: 470,
    stock: 42,
    imageUrl: "",
    isActive: true,
    isRecentlyAdded: true,
    warranty: "Consumable Item",
    specifications: [
      "Minerals Added: Copper & Zinc",
      "Length: 8-inch Inline",
      "Shelf Life: 12 Months or 6000L",
      "Leak-Proof Ultrasonic Weld",
    ],
  },
  {
    id: "prod-cart-07",
    name: "AquaPure Hollow Fiber UF Membrane Cartridge",
    category: "Filter Cartridges",
    description:
      "0.01-micron ultrafiltration hollow fiber cartridge that blocks bacteria and cysts without needing electricity.",
    price: 520,
    wholesalePrice: 280,
    stock: 64,
    imageUrl: "",
    isActive: true,
    warranty: "Consumable Item",
    specifications: [
      "Pore Size: 0.01 Micron",
      "Length: 8-inch Inline",
      "Bacteria Removal: 99.9%",
      "Flow Rate: 1.5 LPM",
    ],
  },
  {
    id: "prod-cart-08",
    name: "AquaPure Complete 4-Stage Annual Filter Kit",
    category: "Filter Cartridges",
    description:
      "Value maintenance combo including Spun PP filter, Inline Sediment, Pre-Carbon, Post-Carbon, 1m RO pipe & 4 elbow connectors.",
    price: 1290,
    wholesalePrice: 780,
    stock: 46,
    imageUrl: "",
    isActive: true,
    isFeatured: true,
    warranty: "Combo Pack",
    specifications: [
      "Includes: Spun, Sediment, Pre-Carbon, Post-Carbon",
      "Bonus: 1m Tubing + 4 Elbow Fittings",
      "Compatibility: Universal Domestic RO",
      "Recommended Service Cycle: Annual",
    ],
  },
  {
    id: "prod-spare-01",
    name: "AquaPure 24V 2.5A SMPS Power Adapter",
    category: "Spare Parts",
    description:
      "Short-circuit and surge-protected 24V DC 2.5A SMPS adapter compatible with 75 GPD and 100 GPD RO booster pumps.",
    price: 650,
    wholesalePrice: 390,
    stock: 55,
    imageUrl: "",
    isActive: true,
    isPopular: true,
    warranty: "6 Months Warranty",
    specifications: [
      "Input: 100-270V AC 50Hz",
      "Output: 24V DC, 2.5A",
      "Protection: Over-Voltage & Surge",
      "Cable Length: 1.5 Meters",
    ],
  },
  {
    id: "prod-spare-02",
    name: "AquaPure 24V DC Solenoid Valve (SV)",
    category: "Spare Parts",
    description:
      "Automatic electromagnetic water shut-off valve that stops raw water supply whenever the purifier tank is full or power is off.",
    price: 390,
    wholesalePrice: 210,
    stock: 70,
    imageUrl: "",
    isActive: true,
    warranty: "6 Months Warranty",
    specifications: [
      "Voltage: 24V DC",
      "Body: Heavy Brass Core & Nylon Shell",
      "Ports: 1/4 inch Quick-Connect",
      "Working Pressure: 0-120 PSI",
    ],
  },
  {
    id: "prod-spare-03",
    name: "AquaPure 11W UV Quartz Lamp & Choke Set",
    category: "Spare Parts",
    description:
      "Replacement 11-watt 4-pin germicidal UV-C lamp paired with a matching electronic UV ballast for domestic UV/RO purifiers.",
    price: 780,
    wholesalePrice: 480,
    stock: 38,
    imageUrl: "",
    isActive: true,
    warranty: "3 Months Lamp Warranty",
    specifications: [
      "Wattage: 11W (254nm UV-C)",
      "Pin Type: 4-Pin Single Side",
      "Ballast Included: Yes (230V AC)",
      "Rated Life: 8000 Hours",
    ],
  },
  {
    id: "prod-spare-04",
    name: "AquaPure Digital TDS Meter with Carry Pouch",
    category: "Spare Parts",
    description:
      "Pocket digital water quality tester that measures Total Dissolved Solids (0–9990 ppm) and temperature in seconds.",
    price: 490,
    wholesalePrice: 270,
    stock: 95,
    imageUrl: "",
    isActive: true,
    isFeatured: true,
    isPopular: true,
    warranty: "6 Months Warranty",
    specifications: [
      "Range: 0 - 9990 ppm",
      "Accuracy: ±2%",
      "Hold Function: Auto Hold & Auto Off",
      "Battery: 2x LR44 Included",
    ],
  },
  {
    id: "prod-spare-05",
    name: "AquaPure 10-inch Pre-Filter Housing Bowl + Spanner",
    category: "Spare Parts",
    description:
      "Heavy-duty double O-ring external pre-filter housing bowl with wall bracket, screws, 2 connectors, and opening spanner wrench.",
    price: 480,
    wholesalePrice: 260,
    stock: 60,
    imageUrl: "",
    isActive: true,
    warranty: "1 Year Crack-Proof Guarantee",
    specifications: [
      "Size: Standard 10-inch",
      "Seal: Double Silicone O-Ring",
      "Included: Bowl, Bracket, Spanner, 2 Elbows",
      "Material: Virgin Polypropylene",
    ],
  },
  {
    id: "prod-spare-06",
    name: "AquaPure Food-Grade 1/4 inch RO Tubing (10m Roll)",
    category: "Spare Parts",
    description:
      "Flexible 10-meter LLDPE food-grade white water pipe (1/4 inch OD) for RO inlet, pure outlet, and drain lines.",
    price: 260,
    wholesalePrice: 140,
    stock: 110,
    imageUrl: "",
    isActive: true,
    warranty: "Food-Grade Certified",
    specifications: [
      "Length: 10 Meters",
      "Outer Diameter: 1/4 inch (6.35 mm)",
      "Material: Virgin LLDPE",
      "Burst Pressure: 230 PSI",
    ],
  },
  {
    id: "prod-spare-07",
    name: "AquaPure Float Valve + Flow Restrictor FR-450 Kit",
    category: "Spare Parts",
    description:
      "Combined tank auto-cut float micro-switch and 450 ml/min capillary flow restrictor for maintaining optimal RO recovery pressure.",
    price: 320,
    wholesalePrice: 170,
    stock: 82,
    imageUrl: "",
    isActive: true,
    isRecentlyAdded: true,
    warranty: "Replacement Kit",
    specifications: [
      "Flow Restrictor: 450 ml/min",
      "Float Switch: 5A Micro-Switch",
      "Fittings: 1/4 inch Quick-Connect",
      "Use Case: Tank Full Auto Shutoff",
    ],
  },
];

// Attach each product's imageKey and local studio image so every product stores
// a verified image reference in code and Firestore before Cloudinary URLs are added in Stage 7.
export const CATALOG_PRODUCTS: Product[] = RAW_CATALOG_PRODUCTS.map((product) => {
  const imageKey = resolveProductImageKey(product.name, product.category);
  return {
    ...product,
    imageKey,
    localImage: resolveProductImage(product.name, product.category, imageKey),
  };
});

export const SAMPLE_ORDERS: SampleOrder[] = [
  {
    id: "ord-101",
    orderNumber: "AQP-2026-1042",
    createdAt: "14 Dec 2026",
    status: "Delivered",
    paymentStatus: "Paid",
    totalAmount: 14990,
    itemCount: 1,
    primaryProductName: "AquaPure Crest Pro 12L RO+UV+UF+TDS",
    deliveryCity: "Pune",
  },
  {
    id: "ord-102",
    orderNumber: "AQP-2026-1089",
    createdAt: "16 Dec 2026",
    status: "Shipped",
    paymentStatus: "Paid",
    totalAmount: 1780,
    itemCount: 2,
    primaryProductName: "AquaPure Complete 4-Stage Annual Filter Kit",
    deliveryCity: "Pune",
  },
];

export const SAMPLE_NOTIFICATIONS: SampleNotification[] = [
  {
    id: "notif-1",
    type: "Order updates",
    title: "Order AQP-2026-1089 Shipped",
    message: "Your filter kit has been dispatched and is expected to arrive tomorrow.",
    timestamp: "2 hours ago",
    isRead: false,
  },
  {
    id: "notif-2",
    type: "Service updates",
    title: "Filter Replacement Reminder",
    message: "It has been 6 months since your last sediment pre-filter change. Book servicing anytime.",
    timestamp: "Yesterday",
    isRead: false,
  },
  {
    id: "notif-3",
    type: "Order confirmation",
    title: "Order AQP-2026-1042 Confirmed",
    message: "Thank you for ordering AquaPure Crest Pro 12L RO+UV+UF+TDS.",
    timestamp: "14 Dec 2026",
    isRead: true,
  },
  {
    id: "notif-4",
    type: "Promotional notifications",
    title: "Monsoon Pure Water Offer",
    message: "Get free installation + 1-year pre-filter kit on all RO Water Purifiers.",
    timestamp: "10 Dec 2026",
    isRead: true,
  },
];
