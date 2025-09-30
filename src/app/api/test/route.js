import { testConnection } from '../../../lib/db';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    try {
      // Test the MySQL connection
      const isConnected = await testConnection();

      if (isConnected) {
        res.status(200).json({
          message: 'MySQL database is connected!',
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(500).json({
          error: 'Database connection failed'
        });
      }
    } catch (error) {
      console.error('Database connection error:', error);
      res.status(500).json({
        error: 'Database connection failed',
        details: error.message
      });
    }
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}
