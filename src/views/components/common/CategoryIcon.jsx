import React from 'react';
import {
  Activity,
  Armchair,
  BedDouble,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  Car,
  Cog,
  Compass,
  Disc,
  Factory,
  FlaskConical,
  GraduationCap,
  HardHat,
  HeartPulse,
  Landmark,
  Laptop,
  Layers,
  LayoutGrid,
  Megaphone,
  Package,
  Palette,
  Pill,
  Printer,
  School,
  Scissors,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Siren,
  Stethoscope,
  Store,
  TrendingUp,
  Truck,
  Tv,
  Users,
  Utensils,
  Wrench
} from 'lucide-react';

const ICON_MAP = {
  Activity: { Icon: Activity, color: '#0F4C81', bg: '#EAF3FC' },
  Armchair: { Icon: Armchair, color: '#B45309', bg: '#FEF8E7' },
  BedDouble: { Icon: BedDouble, color: '#0F4C81', bg: '#EAF3FC' },
  BookOpen: { Icon: BookOpen, color: '#0A2E4D', bg: '#EAF3FC' },
  Briefcase: { Icon: Briefcase, color: '#0F4C81', bg: '#EAF3FC' },
  Building2: { Icon: Building2, color: '#0F4C81', bg: '#EAF3FC' },
  Calendar: { Icon: Calendar, color: '#B45309', bg: '#FEF8E7' },
  Car: { Icon: Car, color: '#0F4C81', bg: '#EAF3FC' },
  Cog: { Icon: Cog, color: '#0F4C81', bg: '#EAF3FC' },
  Disc: { Icon: Disc, color: '#0A2E4D', bg: '#EAF3FC' },
  Factory: { Icon: Factory, color: '#0F4C81', bg: '#EAF3FC' },
  FlaskConical: { Icon: FlaskConical, color: '#0A2E4D', bg: '#EAF3FC' },
  GraduationCap: { Icon: GraduationCap, color: '#0F4C81', bg: '#EAF3FC' },
  HardHat: { Icon: HardHat, color: '#B45309', bg: '#FEF8E7' },
  HeartPulse: { Icon: HeartPulse, color: '#0F4C81', bg: '#EAF3FC' },
  Landmark: { Icon: Landmark, color: '#0A2E4D', bg: '#EAF3FC' },
  Laptop: { Icon: Laptop, color: '#0F4C81', bg: '#EAF3FC' },
  Layers: { Icon: Layers, color: '#0A2E4D', bg: '#EAF3FC' },
  LayoutGrid: { Icon: LayoutGrid, color: '#0F4C81', bg: '#EAF3FC' },
  Megaphone: { Icon: Megaphone, color: '#B45309', bg: '#FEF8E7' },
  Package: { Icon: Package, color: '#0F4C81', bg: '#EAF3FC' },
  Palette: { Icon: Palette, color: '#B45309', bg: '#FEF8E7' },
  Pill: { Icon: Pill, color: '#0F4C81', bg: '#EAF3FC' },
  Printer: { Icon: Printer, color: '#0A2E4D', bg: '#EAF3FC' },
  School: { Icon: School, color: '#0F4C81', bg: '#EAF3FC' },
  Scissors: { Icon: Scissors, color: '#0A2E4D', bg: '#EAF3FC' },
  ShieldCheck: { Icon: ShieldCheck, color: '#0F4C81', bg: '#EAF3FC' },
  Shirt: { Icon: Shirt, color: '#0F4C81', bg: '#EAF3FC' },
  ShoppingBag: { Icon: ShoppingBag, color: '#B45309', bg: '#FEF8E7' },
  Siren: { Icon: Siren, color: '#0F4C81', bg: '#EAF3FC' },
  Sparkles: { Icon: Compass, color: '#B45309', bg: '#FEF8E7' },
  Compass: { Icon: Compass, color: '#0A2E4D', bg: '#EAF3FC' },
  Stethoscope: { Icon: Stethoscope, color: '#0F4C81', bg: '#EAF3FC' },
  Store: { Icon: Store, color: '#B45309', bg: '#FEF8E7' },
  TrendingUp: { Icon: TrendingUp, color: '#0F4C81', bg: '#EAF3FC' },
  Truck: { Icon: Truck, color: '#0F4C81', bg: '#EAF3FC' },
  Tv: { Icon: Tv, color: '#0A2E4D', bg: '#EAF3FC' },
  Users: { Icon: Users, color: '#0F4C81', bg: '#EAF3FC' },
  Utensils: { Icon: Utensils, color: '#B45309', bg: '#FEF8E7' },
  Wrench: { Icon: Wrench, color: '#0F4C81', bg: '#EAF3FC' }
};

export function CategoryIcon({ name, size = 24, className = '', withTile = false }) {
  const entry = ICON_MAP[name] || ICON_MAP.Building2;
  const IconComp = entry.Icon;

  if (withTile) {
    return (
      <span
        className={className}
        style={{
          width: 48,
          height: 48,
          borderRadius: 12,
          backgroundColor: entry.bg,
          color: entry.color,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0
        }}
        aria-hidden="true"
      >
        <IconComp size={size} strokeWidth={2} />
      </span>
    );
  }

  return <IconComp size={size} style={{ color: entry.color }} className={className} strokeWidth={2} aria-hidden="true" />;
}
