import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { HomePage } from "./pages/HomePage";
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
        <main>
            <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/reports" element={<ReportListPage />} />
                <Route path="/report/:id" element={<ReportDetailPage />} />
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
            </Routes>
        </main>
    );
}
