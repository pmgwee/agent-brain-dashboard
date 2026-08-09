import {
  Activity,
  FolderGit2,
  Gauge,
  HardDrive,
  History,
  LayoutDashboard,
  Rocket,
  Search,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  /** Section anchor on the dashboard page. */
  href: string;
  icon: LucideIcon;
}

/**
 * Sidebar / bottom-nav entries. Each is an in-page anchor so the whole
 * dashboard stays a single, calmly-scrolling surface.
 */
export const navItems: NavItem[] = [
  { label: "Overview", href: "#top", icon: LayoutDashboard },
  { label: "Service", href: "#service", icon: Activity },
  { label: "Deployment", href: "#deployment", icon: Rocket },
  { label: "Storage", href: "#storage", icon: HardDrive },
  { label: "Projects", href: "#projects", icon: FolderGit2 },
  { label: "Retrieval", href: "#retrieval", icon: Search },
  { label: "Session replay", href: "#replay", icon: History },
  { label: "Token baseline", href: "#tokens", icon: Gauge },
  { label: "Configuration", href: "#config", icon: SlidersHorizontal },
];
