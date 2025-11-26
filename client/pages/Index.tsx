import Layout from "@/components/Layout";
import CategoryCard from "@/components/CategoryCard";
import SummaryCard from "@/components/SummaryCard";
import { useState, useEffect } from "react";
import { getDashboardSummary } from "@/lib/firebase";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef } from "react";

const categories = [
  {
    icon: "👥",
    title: "Structure de la main-d'œuvre et du personnel",
    description: "Gérez la hiérarchie organisationnelle et les détails du personnel",
    href: "/workforce",
  },
  {
    icon: "📋",
    title: "Recrutement et intégration",
    description: "Processus d'embauche et d'intégration",
    href: "/recruitment",
  },
  {
    icon: "📅",
    title: "Présence et absentéisme",
    description: "Suivi de la présence et gestion des congés",
    href: "/attendance",
  },
  {
    icon: "⏱️",
    title: "Heures et performance",
    description: "Heures de travail et métriques de performance",
    href: "/performance",
  },
  {
    icon: "📊",
    title: "Rotation et mobilité",
    description: "Transferts d'employés et analyse du roulement",
    href: "/turnover",
  },
  {
    icon: "⚠️",
    title: "Incidents / Discipline",
    description: "Rapports d'incidents et actions disciplinaires",
    href: "/incidents",
  },
  {
    icon: "🚪",
    title: "Suivi des départs ou sorties",
    description: "Gestion des sorties et départs d'employés",
    href: "/departures",
  },
  {
    icon: "🌍",
    title: "Suivi de la main-d'œuvre par secteur",
    description: "Analyses de la main-d'œuvre par secteur",
    href: "/sector",
  },
];

interface DashboardSummary {
  totalWorkers: number;
  totalFarms: number;
  workersEntering: number;
  workersLeaving: number;
}

interface AttendanceStats {
  totalPresent: number;
  totalAbsent: number;
  attendanceRate: number;
  absenceRate: number;
}

interface WorkforceStats {
  totalDepartments: number;
  averageAge: number;
  totalMen: number;
  totalWomen: number;
  totalWorkers: number;
}

interface SectorStats {
  totalFarms: number;
  averageWorkersPerId: number;
}

export default function Index() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [attendanceStats, setAttendanceStats] = useState<AttendanceStats | null>(null);
  const [workforceStats, setWorkforceStats] = useState<WorkforceStats | null>(null);
  const [sectorStats, setSectorStats] = useState<SectorStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let isMounted = true;
    const abortControllers: AbortController[] = [];
    const timeoutIds: NodeJS.Timeout[] = [];

    const fetchWithTimeout = async (url: string, timeout = 15000): Promise<Response | null> => {
      const controller = new AbortController();
      abortControllers.push(controller);
      const timeoutId = setTimeout(() => {
        if (isMounted) {
          try {
            controller.abort();
          } catch (e) {
            // Ignore errors from abort
          }
        }
      }, timeout);
      timeoutIds.push(timeoutId);

      try {
        const response = await fetch(url, { signal: controller.signal });
        clearTimeout(timeoutId);
        return response;
      } catch (err) {
        clearTimeout(timeoutId);
        if (isMounted && err instanceof Error && err.name === 'AbortError') {
          console.debug('Request timeout or aborted');
          return null;
        }
        if (!isMounted) {
          return null;
        }
        return null;
      }
    };

    const fetchAllStats = async () => {
      try {
        if (!isMounted) return;
        setLoading(true);

        // Fetch dashboard summary with proper error handling
        try {
          const dashboardData = await getDashboardSummary();
          if (!isMounted) return;

          setSummary({
            totalWorkers: dashboardData.totalWorkers,
            totalFarms: dashboardData.totalFarms,
            workersEntering: dashboardData.workersEntering,
            workersLeaving: dashboardData.workersLeaving,
          });

          // Calculate sector stats from dashboard data
          if (dashboardData.farms) {
            const farmCount = dashboardData.farms.length;
            const totalWorkerCount = dashboardData.totalWorkers;
            const avgWorkersPerId = farmCount > 0 ? Math.round(totalWorkerCount / farmCount) : 0;

            if (isMounted) {
              setSectorStats({
                totalFarms: farmCount,
                averageWorkersPerId: avgWorkersPerId,
              });
            }
          }
        } catch (err) {
          if (isMounted) {
            // Suppress Firebase AbortError - it's not a critical error
            if (err instanceof Error && err.name === 'AbortError') {
              console.debug("Dashboard fetch was aborted (component unmounted)");
            } else {
              console.error("Error fetching dashboard summary:", err);
            }
            setSummary(null);
            setSectorStats(null);
          }
        }

        // Fetch attendance data in parallel
        fetchWithTimeout("/api/attendance")
          .then((attendanceResponse) => {
            if (!isMounted) return;

            if (attendanceResponse && attendanceResponse.ok) {
              return attendanceResponse.json();
            }
            return null;
          })
          .then((attendanceData) => {
            if (!isMounted) return;

            if (Array.isArray(attendanceData) && attendanceData.length > 0) {
              let totalPresent = 0;
              let totalAbsent = 0;

              for (let i = 1; i < attendanceData.length; i++) {
                const row = attendanceData[i];
                if (!row || !Array.isArray(row)) continue;
                const attendance = (row[10] || "").toString().trim().toUpperCase();
                if (attendance === "T") {
                  totalPresent++;
                } else if (attendance === "I") {
                  totalAbsent++;
                }
              }

              const total = totalPresent + totalAbsent;
              const attendanceRate = total > 0 ? Math.round((totalPresent / total) * 100) : 0;
              const absenceRate = total > 0 ? Math.round((totalAbsent / total) * 100) : 0;

              if (isMounted) {
                setAttendanceStats({
                  totalPresent,
                  totalAbsent,
                  attendanceRate,
                  absenceRate,
                });
              }
            }
          })
          .catch((err) => {
            if (isMounted && err instanceof Error && err.name !== "AbortError") {
              console.debug("Error fetching attendance stats:", err);
            }
          });

        // Fetch workforce data in parallel
        fetchWithTimeout("/api/workforce")
          .then((workforceResponse) => {
            if (!isMounted) return;

            if (workforceResponse && workforceResponse.ok) {
              return workforceResponse.json();
            }
            return null;
          })
          .then((workforceData) => {
            if (!isMounted) return;

            if (Array.isArray(workforceData) && workforceData.length > 0) {
              const departmentSet = new Set<string>();
              let totalAge = 0;
              let totalMen = 0;
              let totalWomen = 0;
              let ageCount = 0;

              for (let i = 1; i < workforceData.length; i++) {
                const row = workforceData[i];
                if (!row || !Array.isArray(row)) continue;

                const dept = (row[11] || "").toString().trim();
                const sexo = (row[4] || "").toString().trim();
                const edad = row[5];

                if (dept) departmentSet.add(dept);

                if (sexo === "H") {
                  totalMen++;
                } else if (sexo === "F") {
                  totalWomen++;
                }

                if (typeof edad === "number" && edad > 0) {
                  totalAge += edad;
                  ageCount++;
                }
              }

              const averageAge = ageCount > 0 ? Math.round(totalAge / ageCount) : 0;
              const totalWorkers = totalMen + totalWomen;

              if (isMounted) {
                setWorkforceStats({
                  totalDepartments: departmentSet.size,
                  averageAge,
                  totalMen,
                  totalWomen,
                  totalWorkers,
                });
              }
            }
          })
          .catch((err) => {
            if (isMounted && err instanceof Error && err.name !== "AbortError") {
              console.debug("Error fetching workforce stats:", err);
            }
          });

        // Set loading to false after a short delay to allow data to come in
        const loadingTimeoutId = setTimeout(() => {
          if (isMounted) {
            setLoading(false);
          }
        }, 1000);
        timeoutIds.push(loadingTimeoutId);
      } catch (err) {
        if (isMounted) {
          console.error("Error in fetchAllStats:", err);
          setLoading(false);
        }
      }
    };

    fetchAllStats();

    return () => {
      isMounted = false;

      // Clear all timeouts
      timeoutIds.forEach(id => {
        clearTimeout(id);
      });

      // Abort all fetch requests
      abortControllers.forEach(controller => {
        try {
          if (!controller.signal.aborted) {
            controller.abort();
          }
        } catch (e) {
          // Silently ignore abort errors
        }
      });
    };
  }, []);

  const scroll = (direction: "left" | "right") => {
    if (scrollContainerRef.current) {
      const scrollAmount = 300;
      if (direction === "left") {
        scrollContainerRef.current.scrollBy({ left: -scrollAmount, behavior: "smooth" });
      } else {
        scrollContainerRef.current.scrollBy({ left: scrollAmount, behavior: "smooth" });
      }
    }
  };

  return (
    <Layout>
      <div className="space-y-8 sm:space-y-12">
        {/* Introduction Section */}
        <div className="text-center space-y-2 sm:space-y-4">
          <h2 className="text-3xl sm:text-4xl font-bold text-primary">
            Bienvenue sur le Tableau de bord RH
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto">
            Gérez tous les aspects de vos ressources humaines dans une seule plateforme centralisée. Sélectionnez une catégorie ci-dessous pour commencer.
          </p>
        </div>

        {/* Summary Cards */}
        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="h-24 bg-muted rounded-lg animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {/* Primary Stats */}
            {summary && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                <SummaryCard
                  icon="👥"
                  title="Total Travailleurs"
                  value={summary.totalWorkers}
                  color="blue"
                />
                <SummaryCard
                  icon="🌾"
                  title="Total Fermes"
                  value={summary.totalFarms}
                  color="green"
                />
                <SummaryCard
                  icon="📥"
                  title="Travailleurs Entrants"
                  value={summary.workersEntering}
                  subtitle="30 derniers jours"
                  color="green"
                />
                <SummaryCard
                  icon="📤"
                  title="Travailleurs Sortants"
                  value={summary.workersLeaving}
                  subtitle="30 derniers jours"
                  color="orange"
                />
              </div>
            )}

            {/* Attendance Stats */}
            {attendanceStats && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                <SummaryCard
                  icon="✅"
                  title="Présents Aujourd'hui"
                  value={attendanceStats.totalPresent}
                  color="green"
                />
                <SummaryCard
                  icon="❌"
                  title="Absents Aujourd'hui"
                  value={attendanceStats.totalAbsent}
                  color="red"
                />
                <SummaryCard
                  icon="📊"
                  title="Taux de Présence"
                  value={`${attendanceStats.attendanceRate}%`}
                  color="blue"
                />
                <SummaryCard
                  icon="📉"
                  title="Taux d'Absence"
                  value={`${attendanceStats.absenceRate}%`}
                  color="orange"
                />
              </div>
            )}

            {/* Workforce Stats */}
            {workforceStats && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                <SummaryCard
                  icon="🏢"
                  title="Départements"
                  value={workforceStats.totalDepartments}
                  color="blue"
                />
                <SummaryCard
                  icon="👨"
                  title="Hommes"
                  value={workforceStats.totalMen}
                  color="green"
                />
                <SummaryCard
                  icon="👩"
                  title="Femmes"
                  value={workforceStats.totalWomen}
                  color="red"
                />
                <SummaryCard
                  icon="🎂"
                  title="Âge Moyen"
                  value={`${workforceStats.averageAge} ans`}
                  color="orange"
                />
              </div>
            )}

            {/* Sector Stats */}
            {sectorStats && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                <SummaryCard
                  icon="🌍"
                  title="Total des Fermes"
                  value={sectorStats.totalFarms}
                  color="green"
                />
                <SummaryCard
                  icon="👥"
                  title="Travailleurs par Ferme (Moyenne)"
                  value={sectorStats.averageWorkersPerId}
                  color="blue"
                />
              </div>
            )}
          </>
        )}

        {/* Categories - YouTube Style Menu */}
        <div>
          <h3 className="text-xl sm:text-2xl font-semibold text-primary mb-4 sm:mb-6">
            Catégories RH
          </h3>
          
          <div className="relative group">
            {/* Left scroll button */}
            <button
              onClick={() => scroll("left")}
              className="absolute -left-4 top-1/2 transform -translate-y-1/2 z-10 hidden lg:flex items-center justify-center w-8 h-8 rounded-full bg-black/20 hover:bg-black/40 text-white transition-all opacity-0 group-hover:opacity-100"
              aria-label="Scroll left"
            >
              <ChevronLeft size={20} />
            </button>

            {/* Scrollable container */}
            <div
              ref={scrollContainerRef}
              className="flex gap-4 overflow-x-auto scrollbar-hide pb-2"
              style={{ scrollBehavior: "smooth" }}
            >
              {categories.map((category) => (
                <div
                  key={category.title}
                  className="flex-shrink-0 w-64"
                >
                  <CategoryCard
                    icon={category.icon}
                    title={category.title}
                    description={category.description}
                    href={category.href}
                  />
                </div>
              ))}
            </div>

            {/* Right scroll button */}
            <button
              onClick={() => scroll("right")}
              className="absolute -right-4 top-1/2 transform -translate-y-1/2 z-10 hidden lg:flex items-center justify-center w-8 h-8 rounded-full bg-black/20 hover:bg-black/40 text-white transition-all opacity-0 group-hover:opacity-100"
              aria-label="Scroll right"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      </div>
    </Layout>
  );
}
