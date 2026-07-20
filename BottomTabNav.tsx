import { Camera, Package, BarChart3, FileText, Settings } from "lucide-react";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";

/**
 * Bottom Tab Navigation
 * Mobile-first navigation for primary app sections.
 */

interface TabItem {
  label: string;
  path: string;
  icon: React.ReactNode;
}

const tabs: TabItem[] = [
  {
    label: "Scanner",
    path: "/scanner",
    icon: <Camera className="w-5 h-5" />,
  },
  {
    label: "Inventory",
    path: "/inventory",
    icon: <Package className="w-5 h-5" />,
  },
  {
    label: "Dashboard",
    path: "/dashboard",
    icon: <BarChart3 className="w-5 h-5" />,
  },
  {
    label: "Reports",
    path: "/reports",
    icon: <FileText className="w-5 h-5" />,
  },
  {
    label: "Settings",
    path: "/settings",
    icon: <Settings className="w-5 h-5" />,
  },
];

export function BottomTabNav() {
  const [location, navigate] = useLocation();

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-border z-50 md:hidden">
      <div className="flex justify-around items-center h-16">
        {tabs.map((tab) => (
          <button
            key={tab.path}
            onClick={() => navigate(tab.path)}
            className={cn(
              "flex flex-col items-center justify-center w-full h-full gap-1 transition-colors",
              location === tab.path
                ? "text-primary bg-primary/5"
                : "text-muted-foreground hover:text-foreground"
            )}
            aria-current={location === tab.path ? "page" : undefined}
          >
            {tab.icon}
            <span className="text-xs font-medium">{tab.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
