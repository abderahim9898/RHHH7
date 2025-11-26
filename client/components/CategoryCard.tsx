import { ReactNode } from "react";
import { Link } from "react-router-dom";

interface CategoryCardProps {
  icon: ReactNode;
  title: string;
  description?: string;
  href: string;
}

export default function CategoryCard({
  icon,
  title,
  description,
  href,
}: CategoryCardProps) {
  return (
    <Link to={href} className="group block h-full">
      <div className="h-full p-6 sm:p-8 rounded-xl bg-card border border-border shadow-card hover:shadow-lg hover:border-accent transition-all duration-300 hover:scale-105 active:scale-95">
        <div className="flex flex-col items-center text-center gap-4">
          <div className="text-4xl sm:text-5xl group-hover:text-accent transition-colors duration-300">
            {icon}
          </div>
          <div>
            <h3 className="text-lg sm:text-xl font-semibold text-card-foreground group-hover:text-accent transition-colors duration-300">
              {title}
            </h3>
            {description && (
              <p className="text-xs sm:text-sm text-muted-foreground mt-2">
                {description}
              </p>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
