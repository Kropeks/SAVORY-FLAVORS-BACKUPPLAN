import { NextResponse } from 'next/server';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  const appId = process.env.EDAMAM_FOOD_DB_APP_ID;
  const apiKey = process.env.EDAMAM_FOOD_DB_API_KEY;

  if (!id) {
    return NextResponse.json({ error: 'ID parameter is required' }, { status: 400 });
  }

  try {
    const response = await fetch(`https://api.edamam.com/api/food-database/v2/parser?ingr=${encodeURIComponent(id)}&app_id=${appId}&app_key=${apiKey}`);
    if (!response.ok) {
      throw new Error(`Edamam API error: ${response.status}`);
    }
    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching from Edamam Food Database API:', error);
    return NextResponse.json({ error: 'Failed to fetch food data' }, { status: 500 });
  }
}
