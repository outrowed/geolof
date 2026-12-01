import { lazy, Suspense } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { SiteLayout } from "./components/SiteChrome";
import { AccountPage } from "./pages/AccountPage";
import { HomePage } from "./pages/HomePage";
import { MapPage } from "./pages/MapPage";
import { PinnedReportPage } from "./pages/PinnedReportPage";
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

function MapRoute() {
    const { search } = useLocation();
    return <MapPage key={search} />;
}

export function App() {
    return (
        <Routes>
            <Route
                path="/"
                element={
                    <main>
                        <HomePage />
                    </main>
                }
            />
            <Route path="/map" element={<SiteLayout fullBleed />}>
                <Route index element={<MapRoute />} />
            </Route>
            <Route element={<SiteLayout />}>
                <Route path="/account" element={<AccountPage />} />
                <Route path="/reports" element={<ReportListPage lostOnly />} />
                <Route path="/report/:id" element={<ReportDetailPage />} />
                <Route path="/new/pin" element={<PinnedReportPage />} />
                <Route path="/new" element={<ReportFormPage />} />
                {DesignSystemPage ? (
                    <Route
                        path="/design"
                        element={
                            <Suspense fallback={null}>
                                <DesignSystemPage />
                            </Suspense>
                        }
                    />
                ) : null}
            </Route>
        </Routes>
    );
}
