import { ReactNode } from "react";

interface SummaryCardProps {
  icon: ReactNode;
  title: string;
  value: number | string;
  subtitle?: string;
  color?: "blue" | "green" | "orange" | "red";
}

export default function SummaryCard({
  icon,
  title,
  value,
  subtitle,
  color = "blue",
}: SummaryCardProps) {
  const colorMap = {
    blue: "bg-blue-50 border-blue-200 text-blue-600",
    green: "bg-green-50 border-green-200 text-green-600",
    orange: "bg-orange-50 border-orange-200 text-orange-600",
    red: "bg-red-50 border-red-200 text-red-600",
  };

  return (
    <div
      className={`p-6 rounded-lg border ${colorMap[color]} shadow-card hover:shadow-lg transition-shadow`}
    >
      <div className="flex items-center gap-4">
        <div className="text-3xl">{icon}</div>
        <div className="flex-1">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <p className="text-3xl font-bold mt-1">{value}</p>
          {subtitle && (
            <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
          )}
        </div>
      </div>
    </div>
  );
}
