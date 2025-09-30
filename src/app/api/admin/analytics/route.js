import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { query } from '@/lib/db';

export async function POST(request) {
  try {
    const session = await auth();
    
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const userEmail = session.user.email?.toLowerCase();
    const userRole = session.user.role?.toUpperCase();
    const isAdminUser = userRole === 'ADMIN' || userEmail === 'savoryadmin@example.com';
    
    if (!isAdminUser) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      );
    }

    const { timeRange = '30days' } = await request.json();
    
    // Calculate date range based on timeRange
    let startDate = new Date();
    let interval = 'DAY';
    let dateFormat = '%Y-%m-%d';
    
    switch (timeRange) {
      case '7days':
        startDate.setDate(startDate.getDate() - 7);
        interval = 'DAY';
        dateFormat = '%Y-%m-%d';
        break;
      case '30days':
        startDate.setDate(startDate.getDate() - 30);
        interval = 'WEEK';
        dateFormat = '%Y-%U';
        break;
      case '12months':
        startDate.setMonth(startDate.getMonth() - 12);
        interval = 'MONTH';
        dateFormat = '%Y-%m';
        break;
      default:
        startDate.setDate(startDate.getDate() - 30);
    }

    // Get user growth data
    const [userGrowth] = await query(
      `SELECT 
        DATE_FORMAT(created_at, ?) as period,
        COUNT(*) as count
      FROM users
      WHERE created_at >= ?
      GROUP BY period
      ORDER BY period ASC`,
      [dateFormat, startDate]
    );

    // Get recipe growth data
    const [recipeGrowth] = await query(
      `SELECT 
        DATE_FORMAT(created_at, ?) as period,
        COUNT(*) as count
      FROM recipes
      WHERE created_at >= ?
      GROUP BY period
      ORDER BY period ASC`,
      [dateFormat, startDate]
    );

    // Get total users and new users
    const [totalUsers] = await query('SELECT COUNT(*) as count FROM users');
    const [newUsers] = await query(
      'SELECT COUNT(*) as count FROM users WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)'
    );

    // Get total recipes and new recipes
    const [totalRecipes] = await query('SELECT COUNT(*) as count FROM recipes');
    const [newRecipes] = await query(
      'SELECT COUNT(*) as count FROM recipes WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)'
    );

    // Get active users (last 30 days)
    const [activeUsers] = await query(
      'SELECT COUNT(DISTINCT user_id) as count FROM user_sessions WHERE last_activity >= DATE_SUB(NOW(), INTERVAL 30 DAY)'
    );

    // Get top recipes
    const [topRecipes] = await query(
      `SELECT 
        r.id,
        r.title as name,
        r.views,
        (SELECT COUNT(*) FROM recipe_likes rl WHERE rl.recipe_id = r.id) as likes
      FROM recipes r
      ORDER BY r.views DESC, likes DESC
      LIMIT 5`
    );

    // Get traffic sources (mock data for now)
    const trafficSources = [
      { name: 'Direct', value: 35 },
      { name: 'Social', value: 25 },
      { name: 'Referral', value: 20 },
      { name: 'Organic', value: 15 },
      { name: 'Email', value: 5 },
    ];

    return NextResponse.json({
      success: true,
      data: {
        userGrowth,
        recipeGrowth,
        totalUsers: totalUsers?.count || 0,
        newUsers: newUsers?.count || 0,
        totalRecipes: totalRecipes?.count || 0,
        newRecipes: newRecipes?.count || 0,
        activeUsers: activeUsers?.count || 0,
        topRecipes: topRecipes || [],
        trafficSources,
        avgSessionDuration: '4m 32s', // Mock data
        bounceRate: '42%', // Mock data
      },
    });
  } catch (error) {
    console.error('Error in analytics API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
