import {
  BadgeCheck,
  BedDouble,
  Briefcase,
  Droplets,
  Fuel,
  HeartPulse,
  Plane,
  ShieldAlert,
} from 'lucide-react';

export const MODULES = [
  {
    slug: 'oil',
    brand: 'OilFlow',
    name: 'Oil & Grease Usage Management',
    category: 'Plant & Maintenance',
    icon: Droplets,
    path: '/oil',
  },
  {
    slug: 'leave',
    brand: 'RosterFlow',
    name: 'Roster & Leave Flight Management',
    category: 'HRGA & Travel',
    icon: Plane,
    path: '/leave',
  },
  {
    slug: 'hazard',
    brand: 'HazardFlow',
    name: 'HSE Hazard & Unsafe Condition Report',
    category: 'HSE Safety',
    icon: ShieldAlert,
    path: '/hazard',
  },
  {
    slug: 'camp',
    brand: 'CampFlow',
    name: 'Camp Mess, Catering & Light Vehicle',
    category: 'Site Services & GA',
    icon: BedDouble,
    path: '/camp',
  },
  {
    slug: 'recruitment',
    brand: 'TalentFlow',
    name: 'Recruitment, Bilingual CV OCR & Offers',
    category: 'HRD & Talent',
    icon: Briefcase,
    path: '/recruitment',
  },
  {
    slug: 'ftw',
    brand: 'SafeFit',
    name: 'Daily Fit-To-Work & Fatigue Screening',
    category: 'HSE Health',
    icon: HeartPulse,
    path: '/ftw',
  },
  {
    slug: 'permit',
    brand: 'MinePass',
    name: 'Mine Permit, SIMPER & KIMPER Cards',
    category: 'HSE Compliance',
    icon: BadgeCheck,
    path: '/permit',
  },
  {
    slug: 'fuel',
    brand: 'FuelFlow',
    name: 'FIMCS Fuel Management & AI Meter OCR',
    category: 'Fuel & Supply Ops',
    icon: Fuel,
    path: '/fuel',
  },
];

export const MODULE_BY_SLUG = Object.fromEntries(MODULES.map((m) => [m.slug, m]));
