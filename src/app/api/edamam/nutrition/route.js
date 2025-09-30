import { NextResponse } from 'next/server';

export async function POST(request) {
  const body = await request.json();
  const { ingredients } = body;
  const appId = process.env.EDAMAM_NUTRIENTS_APP_ID;
  const apiKey = process.env.EDAMAM_NUTRIENTS_API_KEY;

  if (!ingredients || !Array.isArray(ingredients)) {
    return NextResponse.json({ error: 'Ingredients array is required' }, { status: 400 });
  }

  try {
    const response = await fetch('https://api.edamam.com/api/nutrition-details?app_id=' + appId + '&app_key=' + apiKey, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ingr: ingredients }),
    });
    if (!response.ok) {
      throw new Error(`Edamam API error: ${response.status}`);
    }
    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching from Edamam Nutrition API:', error);
    return NextResponse.json({ error: 'Failed to fetch nutrition data' }, { status: 500 });
  }
}
