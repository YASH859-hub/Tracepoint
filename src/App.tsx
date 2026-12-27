import { useCallback, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useTracepointStore } from './store/useTracepointStore';
import { AppShell } from './components/layout/AppShell';
import { RouteErrorBoundary } from './components/layout/RouteErrorBoundary';
import { LaunchTransition } from './components/home/LaunchTransition';
import { HomePage } from './pages/HomePage';
import { CommandCenterPage } from './pages/CommandCenterPage';
import { EventStreamPage } from './pages/EventStreamPage';
import { InvestigationPage } from './pages/InvestigationPage';
import { SimulatorPage } from './pages/SimulatorPage';

function AppRoutes() {
  const navigate = useNavigate();
  const { loadInitialData, launchTransitionActive, setLaunchTransitionActive } =
    useTracepointStore();

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  const handleLaunchComplete = useCallback(() => {
    setLaunchTransitionActive(false);
    navigate('/console');
  }, [navigate, setLaunchTransitionActive]);

  return (
    <>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route
          path="/console/*"
          element={
            <AppShell>
              <RouteErrorBoundary>
                <Routes>
                  <Route index element={<CommandCenterPage />} />
                  <Route path="events" element={<EventStreamPage />} />
                  <Route path="attack-paths" element={<InvestigationPage />} />
                  <Route path="simulator" element={<SimulatorPage />} />
                  <Route path="*" element={<Navigate to="/console" replace />} />
                </Routes>
              </RouteErrorBoundary>
            </AppShell>
          }
        />
        <Route path="/investigation" element={<Navigate to="/console/attack-paths" replace />} />
        <Route path="/events" element={<Navigate to="/console/events" replace />} />
        <Route path="/simulator" element={<Navigate to="/console/simulator" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <LaunchTransition active={launchTransitionActive} onComplete={handleLaunchComplete} />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
