// Home Page - Landing page for participants
import { useAuth } from '../context/AuthContext';

const Home = () => {
  const { user, isAuthenticated } = useAuth();

  return (
    <div style={{ padding: '2rem', textAlign: 'center' }}>
      <h1>Welcome to Felicity Event Management System</h1>
      
      {isAuthenticated ? (
        <div>
          <p>Hello, {user.firstName}!</p>
          <p>Your Role: <strong>{user.role}</strong></p>
          <p style={{ marginTop: '2rem', color: '#666' }}>
            Events listing will be displayed here in the next phase
          </p>
        </div>
      ) : (
        <div>
          <p>Please login or register to explore events!</p>
        </div>
      )}
    </div>
  );
};

export default Home;
