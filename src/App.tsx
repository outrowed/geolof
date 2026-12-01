import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { SiteLayout } from "./components/SiteChrome";
import { HomePage } from "./pages/HomePage";
import { MapPage } from "./pages/MapPage";
import { ReportDetailPage } from "./pages/ReportDetailPage";
import { ReportFormPage } from "./pages/ReportFormPage";
import { ReportListPage } from "./pages/ReportListPage";

const DesignSystemPage = __GEOLOF_DESIGN_SYSTEM__
    ? lazy(() =>
          import("./pages/DesignSystemPage").then(({ DesignSystemPage }) => ({
              default: DesignSystemPage,
          })),
      )
    : null;

export function App() {
    return (
        <Routes>
            <Route element={<SiteLayout />}>
                <Route path="/" element={<MapPage />} />
                <Route path="/about" element={<HomePage />} />
                <Route path="/reports" element={<ReportListPage lostOnly />} />
                <Route path="/report/:id" element={<ReportDetailPage />} />
                <Route path="/new" element={<ReportFormPage />} />
            </Route>
            {DesignSystemPage ? (
                <Route
                    path="/design"
                    element={
                        <Suspense fallback={null}>
                            <main>
                                <DesignSystemPage />
                            </main>
                        </Suspense>
                    }
                />
            ) : null}
        </Routes>
    );
}
