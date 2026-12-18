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
  Sparkles,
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
  Activity: { Icon: Activity, color: '#0F4C81', bg: '#EAF3FA' },
  Armchair: { Icon: Armchair, color: '#15803D', bg: '#DCFCE7' },
  BedDouble: { Icon: BedDouble, color: '#0F4C81', bg: '#EAF3FA' },
  BookOpen: { Icon: BookOpen, color: '#15803D', bg: '#DCFCE7' },
  Briefcase: { Icon: Briefcase, color: '#0F4C81', bg: '#EAF3FA' },
  Building2: { Icon: Building2, color: '#0F4C81', bg: '#EAF3FA' },
  Calendar: { Icon: Calendar, color: '#15803D', bg: '#DCFCE7' },
  Car: { Icon: Car, color: '#0F4C81', bg: '#EAF3FA' },
  Cog: { Icon: Cog, color: '#0F4C81', bg: '#EAF3FA' },
  Disc: { Icon: Disc, color: '#15803D', bg: '#DCFCE7' },
  Factory: { Icon: Factory, color: '#0F4C81', bg: '#EAF3FA' },
  FlaskConical: { Icon: FlaskConical, color: '#15803D', bg: '#DCFCE7' },
  GraduationCap: { Icon: GraduationCap, color: '#0F4C81', bg: '#EAF3FA' },
  HardHat: { Icon: HardHat, color: '#15803D', bg: '#DCFCE7' },
  HeartPulse: { Icon: HeartPulse, color: '#0F4C81', bg: '#EAF3FA' },
  Landmark: { Icon: Landmark, color: '#15803D', bg: '#DCFCE7' },
  Laptop: { Icon: Laptop, color: '#0F4C81', bg: '#EAF3FA' },
  Layers: { Icon: Layers, color: '#15803D', bg: '#DCFCE7' },
  LayoutGrid: { Icon: LayoutGrid, color: '#0F4C81', bg: '#EAF3FA' },
  Megaphone: { Icon: Megaphone, color: '#15803D', bg: '#DCFCE7' },
  Package: { Icon: Package, color: '#0F4C81', bg: '#EAF3FA' },
  Palette: { Icon: Palette, color: '#15803D', bg: '#DCFCE7' },
  Pill: { Icon: Pill, color: '#0F4C81', bg: '#EAF3FA' },
  Printer: { Icon: Printer, color: '#15803D', bg: '#DCFCE7' },
  School: { Icon: School, color: '#0F4C81', bg: '#EAF3FA' },
  Scissors: { Icon: Scissors, color: '#15803D', bg: '#DCFCE7' },
  ShieldCheck: { Icon: ShieldCheck, color: '#15803D', bg: '#DCFCE7' },
  Shirt: { Icon: Shirt, color: '#0F4C81', bg: '#EAF3FA' },
  ShoppingBag: { Icon: ShoppingBag, color: '#15803D', bg: '#DCFCE7' },
  Siren: { Icon: Siren, color: '#0F4C81', bg: '#EAF3FA' },
  Sparkles: { Icon: Sparkles, color: '#15803D', bg: '#DCFCE7' },
  Stethoscope: { Icon: Stethoscope, color: '#0F4C81', bg: '#EAF3FA' },
  Store: { Icon: Store, color: '#15803D', bg: '#DCFCE7' },
  TrendingUp: { Icon: TrendingUp, color: '#15803D', bg: '#DCFCE7' },
  Truck: { Icon: Truck, color: '#0F4C81', bg: '#EAF3FA' },
  Tv: { Icon: Tv, color: '#15803D', bg: '#DCFCE7' },
  Users: { Icon: Users, color: '#0F4C81', bg: '#EAF3FA' },
  Utensils: { Icon: Utensils, color: '#15803D', bg: '#DCFCE7' },
  Wrench: { Icon: Wrench, color: '#0F4C81', bg: '#EAF3FA' }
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
