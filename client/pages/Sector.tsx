import Layout from "@/components/Layout";
import FilterPanel from "@/components/FilterPanel";
import AnalyticsCharts from "@/components/AnalyticsCharts";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import {
  getFarms,
  getWorkersByFarm,
  type Farm,
  type Worker,
} from "@/lib/firebase";

// Helper function to calculate days worked
const calculateDaysWorked = (entryDate: string, exitDate?: string): number => {
  const start = new Date(entryDate);
  const end = exitDate ? new Date(exitDate) : new Date();
  const diffTime = Math.abs(end.getTime() - start.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
};

// Helper function to calculate average period for a farm
const calculateAveragePeriod = (workers: Worker[]): number => {
  if (workers.length === 0) return 0;
  const totalDays = workers.reduce((sum, worker) => {
    return sum + calculateDaysWorked(worker.dateEntree, worker.dateSortie);
  }, 0);
  return Math.round(totalDays / workers.length);
};

export default function Sector() {
  const [farms, setFarms] = useState<Farm[]>([]);
  const [workersMap, setWorkersMap] = useState<Record<string, Worker[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedFarm, setExpandedFarm] = useState<string | null>(null);

  // Filter states
  const [selectedFarms, setSelectedFarms] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Initialize default date range (last 6 months)
  useEffect(() => {
    const now = new Date();
    const sixMonthsAgo = new Date(
      now.getFullYear(),
      now.getMonth() - 6,
      now.getDate(),
    );

    setEndDate(now.toISOString().split("T")[0]);
    setStartDate(sixMonthsAgo.toISOString().split("T")[0]);
  }, []);

  useEffect(() => {
    let isMounted = true;

    const fetchData = async () => {
      try {
        setLoading(true);
        const farmsData = await getFarms();

        if (!isMounted) return;

        setFarms(farmsData);
        // Set all farms as selected by default
        setSelectedFarms(farmsData.map((f) => f.id));

        const workersData: Record<string, Worker[]> = {};
        for (const farm of farmsData) {
          if (!isMounted) return;
          workersData[farm.id] = await getWorkersByFarm(farm.id);
        }

        if (isMounted) {
          setWorkersMap(workersData);
        }
      } catch (err) {
        if (isMounted) {
          console.error("Error fetching sector data:", err);
          setError("Impossible de charger les données du secteur");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, []);

  // Filter workers based on date range and selected farms
  const filteredWorkers = useMemo(() => {
    const filtered: Worker[] = [];

    selectedFarms.forEach((farmId) => {
      const farmWorkers = workersMap[farmId] || [];
      farmWorkers.forEach((worker) => {
        const entryDate = new Date(worker.dateEntree);
        const filterStart = new Date(startDate);
        const filterEnd = new Date(endDate);

        // Include workers who entered within the date range or are currently active
        if (entryDate >= filterStart && entryDate <= filterEnd) {
          filtered.push(worker);
        }
      });
    });

    return filtered;
  }, [selectedFarms, startDate, endDate, workersMap]);

  return (
    <Layout>
      <div className="max-w-7xl mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-accent hover:text-accent/80 transition-colors mb-8 group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          Retour au tableau de bord
        </Link>

        <div className="space-y-8">
          {/* Header */}
          <div className="space-y-2">
            <h1 className="text-4xl font-bold text-primary flex items-center gap-3">
              🌍 Suivi de la main-d'œuvre par secteur
            </h1>
            <p className="text-lg text-muted-foreground">
              Supervisez les travailleurs dans toutes les fermes et leur allocation actuelle
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
              {error}
            </div>
          )}

          {/* Loading State */}
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-32 bg-muted rounded-lg animate-pulse"
                />
              ))}
            </div>
          ) : farms.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">Aucune ferme trouvée</p>
            </div>
          ) : (
            <>
              {/* Filter Panel */}
              <FilterPanel
                farms={farms}
                selectedFarms={selectedFarms}
                onFarmsChange={setSelectedFarms}
                startDate={startDate}
                onStartDateChange={setStartDate}
                endDate={endDate}
                onEndDateChange={setEndDate}
              />

              {/* Analytics Charts */}
              <AnalyticsCharts
                workers={filteredWorkers}
                startDate={startDate}
                endDate={endDate}
              />

              {/* Farms List Section */}
              <div>
                <h2 className="text-2xl font-bold text-primary mb-4">
                  Aperçu des fermes
                </h2>
                <div className="space-y-4">
                  {farms
                    .filter((farm) => selectedFarms.includes(farm.id))
                    .map((farm) => {
                      const workers = workersMap[farm.id] || [];
                      const activeWorkers = workers.filter(
                        (w) => w.statut === "actif",
                      );
                      const isExpanded = expandedFarm === farm.id;
                      const averagePeriod = calculateAveragePeriod(workers);

                      return (
                        <div
                          key={farm.id}
                          className="border border-border rounded-lg overflow-hidden shadow-card hover:shadow-lg transition-shadow"
                        >
                          <button
                            onClick={() =>
                              setExpandedFarm(isExpanded ? null : farm.id)
                            }
                            className="w-full p-6 flex items-center justify-between hover:bg-muted/50 transition-colors"
                          >
                            <div className="flex-1 text-left">
                              <h3 className="text-xl font-semibold text-primary">
                                {farm.nom}
                              </h3>
                              <div className="flex gap-6 mt-2 text-sm text-muted-foreground">
                                <span>
                                  👥 Travailleurs actifs :{" "}
                                  <strong>{activeWorkers.length}</strong>
                                </span>
                                <span>
                                  📊 Total travailleurs :{" "}
                                  <strong>{workers.length}</strong>
                                </span>
                                <span>
                                  🏠 Chambres :{" "}
                                  <strong>{farm.totalChambres}</strong>
                                </span>
                                <span>
                                  ⏱️ Période moyenne :{" "}
                                  <strong>{averagePeriod} jours</strong>
                                </span>
                              </div>
                            </div>
                            <div className="text-2xl transition-transform duration-200">
                              {isExpanded ? "−" : "+"}
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="border-t border-border px-6 py-4 bg-card/50">
                              {workers.length === 0 ? (
                                <p className="text-muted-foreground text-sm">
                                  Aucun travailleur assigné à cette ferme
                                </p>
                              ) : (
                                <div className="space-y-3">
                                  <div className="text-sm font-semibold text-primary mb-3">
                                    Travailleurs dans {farm.nom}
                                  </div>
                                  <div className="grid gap-2 max-h-96 overflow-y-auto">
                                    {workers.map((worker) => {
                                      const daysWorked = calculateDaysWorked(
                                        worker.dateEntree,
                                        worker.dateSortie,
                                      );
                                      return (
                                        <div
                                          key={worker.id}
                                          className="p-3 bg-background rounded border border-border/50 text-sm"
                                        >
                                          <div className="flex justify-between items-start">
                                            <div className="flex-1">
                                              <p className="font-medium text-foreground">
                                                {worker.nom}
                                              </p>
                                              <p className="text-xs text-muted-foreground">
                                                Matricule : {worker.matricule}
                                              </p>
                                            </div>
                                            <div className="flex flex-col items-end gap-1">
                                              <span
                                                className={`px-2 py-1 rounded text-xs font-medium ${
                                                  worker.statut === "actif"
                                                    ? "bg-green-100 text-green-700"
                                                    : "bg-gray-100 text-gray-700"
                                                }`}
                                              >
                                                {worker.statut}
                                              </span>
                                              <span className="text-xs font-medium text-accent">
                                                ⏱️ {daysWorked} days
                                              </span>
                                            </div>
                                          </div>
                                          <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                                            <span>
                                              ���� Entrée : {worker.dateEntree}
                                            </span>
                                            <span>🏠 Chambre : {worker.chambre}</span>
                                            <span>
                                              📍 Secteur : {worker.secteur}
                                            </span>
                                            {worker.dateSortie && (
                                              <span className="text-orange-600">
                                                📤 Sortie : {worker.dateSortie}
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}
