import { Route, Routes } from 'react-router-dom';
import { Layout } from './layout';
import { LiveProvider } from './live';
import Home from './pages/Home';
import Match from './pages/Match';
import Predictions from './pages/Predictions';
import Leaderboard from './pages/Leaderboard';
import Chat from './pages/Chat';
import Ask from './pages/Ask';
import Profile from './pages/Profile';
import Admin from './pages/Admin';

export default function App() {
  return (
    <LiveProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/match" element={<Match />} />
          <Route path="/predictions" element={<Predictions />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/ask" element={<Ask />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/admin" element={<Admin />} />
        </Routes>
      </Layout>
    </LiveProvider>
  );
}
