import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { AssistantPage } from './pages/AssistantPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { LeaderboardPage } from './pages/LeaderboardPage.tsx';
import { LiveChatPage } from './pages/LiveChatPage.tsx';
import { LiveMatchPage } from './pages/LiveMatchPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { MatchDetailsPage } from './pages/MatchDetailsPage.tsx';
import { PredictionsPage } from './pages/PredictionsPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { SignupPage } from './pages/SignupPage.tsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/live" element={<LiveMatchPage />} />
        <Route path="/live/:id" element={<LiveMatchPage />} />
        <Route path="/matches/:id" element={<MatchDetailsPage />} />
        <Route path="/predictions" element={<PredictionsPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/chat" element={<LiveChatPage />} />
        <Route path="/assistant" element={<AssistantPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
