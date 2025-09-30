import axios from 'axios'
import config from '../config/app'

class RecipeAPI {
  constructor() {
    this.calorieNinjasKey = config.api.calorieNinjas.key
    this.calorieNinjasBase = config.api.calorieNinjas.baseURL
    this.mealdbBase = config.api.mealdb.baseURL
    this.edamamBase = config.api.edamam.baseURL
    this.edamamFoodDbAppId = config.api.edamam.foodDbAppId
    this.edamamFoodDbApiKey = config.api.edamam.foodDbApiKey
    this.edamamSearchAppId = config.api.edamam.searchAppId
    this.edamamSearchApiKey = config.api.edamam.searchApiKey
    this.edamamNutrientsAppId = config.api.edamam.nutrientsAppId
    this.edamamNutrientsApiKey = config.api.edamam.nutrientsApiKey
  }

  // CalorieNinjas API Methods
  async getNutritionInfo(query) {
    try {
      if (!this.calorieNinjasKey) {
        console.warn('⚠️ CalorieNinjas API key not configured, skipping nutrition lookup')
        return null
      }

      console.log('🔍 Getting nutrition info for:', query)

      const response = await axios.get(`${this.calorieNinjasBase}/nutrition`, {
        params: { query },
        headers: {
          'X-Api-Key': this.calorieNinjasKey
        }
      })

      if (response.data?.items && response.data.items.length > 0) {
        const nutrition = response.data.items[0]
        console.log('✅ Nutrition info found:', {
          name: nutrition.name,
          calories: nutrition.calories,
          protein: nutrition.protein_g,
          carbs: nutrition.carbohydrates_total_g,
          fat: nutrition.fat_total_g
        })

        // Transform to match our expected format
        return {
          calories: Math.round(nutrition.calories || 0),
          protein: Math.round(nutrition.protein_g || 0),
          fat: Math.round(nutrition.fat_total_g || 0),
          carbs: Math.round(nutrition.carbohydrates_total_g || 0),
          fiber: Math.round(nutrition.fiber_g || 0),
          sugar: Math.round(nutrition.sugar_g || 0)
        }
      } else {
        console.warn('⚠️ No nutrition data found for:', query)
        return null
      }
    } catch (error) {
      console.error('❌ Error fetching nutrition info from CalorieNinjas:', error.response?.data || error.message)

      // If CalorieNinjas fails, try to return basic nutrition estimates
      if (query && query.length > 0) {
        console.log('🔄 Providing basic nutrition estimates for:', query)
        return this.getBasicNutritionEstimate(query)
      }

      return null
    }
  }

  // Fallback method to provide basic nutrition estimates when APIs fail
  getBasicNutritionEstimate(ingredients) {
    console.log('🔄 Calculating basic nutrition estimates for:', ingredients)

    // Basic estimates per ingredient type
    const estimates = {
      chicken: { calories: 165, protein: 31, fat: 3.6, carbs: 0, fiber: 0 },
      beef: { calories: 250, protein: 26, fat: 15, carbs: 0, fiber: 0 },
      fish: { calories: 206, protein: 22, fat: 12, carbs: 0, fiber: 0 },
      rice: { calories: 130, protein: 2.7, fat: 0.3, carbs: 28, fiber: 0.4 },
      pasta: { calories: 131, protein: 5, fat: 1, carbs: 25, fiber: 1.5 },
      bread: { calories: 265, protein: 9, fat: 3, carbs: 49, fiber: 2.7 },
      potato: { calories: 77, protein: 2, fat: 0.1, carbs: 17, fiber: 2.2 },
      tomato: { calories: 18, protein: 0.9, fat: 0.2, carbs: 3.9, fiber: 1.2 },
      onion: { calories: 40, protein: 1.1, fat: 0.1, carbs: 9.3, fiber: 1.7 },
      garlic: { calories: 149, protein: 6.4, fat: 0.5, carbs: 33, fiber: 2.1 },
      cheese: { calories: 113, protein: 7, fat: 9, carbs: 1, fiber: 0 },
      milk: { calories: 42, protein: 3.4, fat: 1, carbs: 5, fiber: 0 },
      egg: { calories: 155, protein: 13, fat: 11, carbs: 1.1, fiber: 0 },
      oil: { calories: 884, protein: 0, fat: 100, carbs: 0, fiber: 0 },
      butter: { calories: 717, protein: 0.9, fat: 81, carbs: 0.1, fiber: 0 },
      sugar: { calories: 387, protein: 0, fat: 0, carbs: 100, fiber: 0 },
      salt: { calories: 0, protein: 0, fat: 0, carbs: 0, fiber: 0 },
      flour: { calories: 364, protein: 10, fat: 1, carbs: 76, fiber: 2.7 },
      default: { calories: 50, protein: 1, fat: 0.5, carbs: 10, fiber: 1 }
    }

    const ingredientList = ingredients.toLowerCase().split(',').map(i => i.trim())
    let totalNutrition = { calories: 0, protein: 0, fat: 0, carbs: 0, fiber: 0 }

    ingredientList.forEach(ingredient => {
      let found = false
      for (const [key, nutrition] of Object.entries(estimates)) {
        if (ingredient.includes(key)) {
          totalNutrition.calories += nutrition.calories
          totalNutrition.protein += nutrition.protein
          totalNutrition.fat += nutrition.fat
          totalNutrition.carbs += nutrition.carbs
          totalNutrition.fiber += nutrition.fiber
          found = true
          break
        }
      }

      if (!found) {
        // Use default values for unknown ingredients
        totalNutrition.calories += estimates.default.calories
        totalNutrition.protein += estimates.default.protein
        totalNutrition.fat += estimates.default.fat
        totalNutrition.carbs += estimates.default.carbs
        totalNutrition.fiber += estimates.default.fiber
      }
    })

    console.log('✅ Basic nutrition estimates calculated:', totalNutrition)
    return totalNutrition
  }

  async getRecipesByCategoryMealDB(category) {
    try {
      const response = await axios.get(`${this.mealdbBase}/filter.php`, {
        params: { c: category }
      })

      if (response.data?.meals) {
        // Get full recipe details for each meal
        const detailedRecipes = await Promise.all(
          response.data.meals.slice(0, 12).map(async (meal) => {
            try {
              const detailResponse = await axios.get(`${this.mealdbBase}/lookup.php`, {
                params: { i: meal.idMeal }
              })
              return detailResponse.data?.meals?.[0]
                ? this.transformMealDBRecipe(detailResponse.data.meals[0])
                : null
            } catch (error) {
              console.error(`Could not get details for meal ${meal.idMeal}:`, error)
              return null
            }
          })
        )
        return detailedRecipes.filter(recipe => recipe !== null)
      }
      return []
    } catch (error) {
      console.error('Error fetching recipes by category from MealDB:', error)
      throw error
    }
  }

  async getRecipesByAreaMealDB(area) {
    try {
      const response = await axios.get(`${this.mealdbBase}/filter.php`, {
        params: { a: area }
      })

      if (response.data?.meals) {
        // Get full recipe details for each meal
        const detailedRecipes = await Promise.all(
          response.data.meals.slice(0, 12).map(async (meal) => {
            try {
              const detailResponse = await axios.get(`${this.mealdbBase}/lookup.php`, {
                params: { i: meal.idMeal }
              })
              return detailResponse.data?.meals?.[0]
                ? this.transformMealDBRecipe(detailResponse.data.meals[0])
                : null
            } catch (error) {
              console.error(`Could not get details for meal ${meal.idMeal}:`, error)
              return null
            }
          })
        )
        return detailedRecipes.filter(recipe => recipe !== null)
      }
      return []
    } catch (error) {
      console.error('Error fetching recipes by area from MealDB:', error)
      throw error
    }
  }
  async getRecipeByIdMealDB(id) {
    try {
      const response = await axios.get(`${this.mealdbBase}/lookup.php`, {
        params: { i: id }
      })

      if (!response.data.meals || response.data.meals.length === 0) {
        throw new Error(`No recipe found with ID: ${id}`)
      }

      return this.transformMealDBRecipe(response.data.meals[0])
    } catch (error) {
      console.error('Error fetching recipe by ID from MealDB:', error)
      throw error
    }
  }

  async getRandomRecipesMealDB(count = 10) {
    try {
      // MealDB random endpoint only returns 1 recipe per call, so we need to make multiple calls
      const promises = Array.from({ length: count }, () =>
        axios.get(`${this.mealdbBase}/random.php`)
      )

      const responses = await Promise.allSettled(promises)
      const recipes = []

      responses.forEach(response => {
        if (response.status === 'fulfilled' && response.value.data?.meals) {
          recipes.push(...response.value.data.meals.map(meal => this.transformMealDBRecipe(meal)))
        }
      })

      // Remove duplicates using a more robust method
      const uniqueRecipes = []
      const seen = new Set()

      recipes.forEach(recipe => {
        const identifier = `${recipe.source}-${recipe.id}-${recipe.title?.toLowerCase()}`
        if (!seen.has(identifier)) {
          seen.add(identifier)
          uniqueRecipes.push(recipe)
        } else {
          console.log('🔄 MealDB random: Removing duplicate recipe:', recipe.title)
        }
      })

      return uniqueRecipes.slice(0, count)
    } catch (error) {
      console.error('Error fetching random recipes from MealDB:', error)
      throw error
    }
  }

  async getCategoriesMealDB() {
    try {
      const response = await axios.get(`${this.mealdbBase}/categories.php`)
      return response.data?.categories || []
    } catch (error) {
      console.error('Error fetching categories from MealDB:', error)
      throw error
    }
  }

  async getAreasMealDB() {
    try {
      const response = await axios.get(`${this.mealdbBase}/list.php`, {
        params: { a: 'list' }
      })
      return response.data?.meals || []
    } catch (error) {
      console.error('Error fetching areas from MealDB:', error)
      throw error
    }
  }

  async getIngredientsMealDB() {
    try {
      const response = await axios.get(`${this.mealdbBase}/list.php`, {
        params: { i: 'list' }
      })
      return response.data?.meals || []
    } catch (error) {
      console.error('Error fetching ingredients from MealDB:', error)
      throw error
    }
  }

  async searchByIngredientMealDB(ingredient) {
    try {
      const response = await axios.get(`${this.mealdbBase}/filter.php`, {
        params: { i: ingredient }
      })

      if (response.data?.meals) {
        // Get full recipe details for each meal
        const detailedRecipes = await Promise.all(
          response.data.meals.slice(0, 12).map(async (meal) => {
            try {
              const detailResponse = await axios.get(`${this.mealdbBase}/lookup.php`, {
                params: { i: meal.idMeal }
              })
              return detailResponse.data?.meals?.[0]
                ? this.transformMealDBRecipe(detailResponse.data.meals[0])
                : null
            } catch (error) {
              console.error(`Could not get details for meal ${meal.idMeal}:`, error)
              return null
            }
          })
        )
        return detailedRecipes.filter(recipe => recipe !== null)
      }
      return []
    } catch (error) {
      console.error('Error searching by ingredient from MealDB:', error)
      throw error
    }
  }

  async searchRecipesByNameMealDB(name) {
    try {
      const response = await axios.get(`${this.mealdbBase}/search.php`, {
        params: { s: name }
      })

      if (response.data?.meals) {
        // Get full recipe details for each meal
        const detailedRecipes = await Promise.all(
          response.data.meals.slice(0, 10).map(async (meal) => {
            try {
              const detailResponse = await axios.get(`${this.mealdbBase}/lookup.php`, {
                params: { i: meal.idMeal }
              })
              return detailResponse.data?.meals?.[0]
                ? this.transformMealDBRecipe(detailResponse.data.meals[0])
                : null
            } catch (error) {
              console.error(`Could not get details for meal ${meal.idMeal}:`, error)
              return null
            }
          })
        )
        return detailedRecipes.filter(recipe => recipe !== null)
      }
      return []
    } catch (error) {
      console.error('Error searching recipes by name from MealDB:', error)
      throw error
    }
  }

  async getPopularRecipesMealDB(count = 10) {
    try {
      // Get random recipes as popular (MealDB doesn't have a popularity endpoint)
      return await this.getRandomRecipesMealDB(count)
    } catch (error) {
      console.error('Error fetching popular recipes from MealDB:', error)
      throw error
    }
  }

  // Transform functions to standardize recipe data
  transformMealDBRecipe(meal) {
    // Extract and clean instructions
    let instructions = meal.strInstructions || ''
    if (instructions) {
      // Clean up the instructions - remove extra whitespace and normalize line breaks
      instructions = instructions
        .replace(/\r\n/g, '\n') // Normalize line breaks
        .replace(/\n\s*\n/g, '\n') // Remove empty lines
        .trim()

      // Split into steps if it looks like a numbered list
      if (instructions.match(/^\d+\./m)) {
        instructions = instructions
          .split(/\n/)
          .map(line => line.replace(/^\d+\.\s*/, '').trim())
          .filter(line => line.length > 0)
          .join('\n')
      }
    }

    // Extract ingredients with measures
    const ingredients = this.extractIngredients(meal)

    console.log('🔄 Transforming MealDB recipe:', {
      id: meal.idMeal,
      title: meal.strMeal,
      hasInstructions: !!instructions && instructions.length > 0,
      instructionsLength: instructions.length,
      ingredientsCount: ingredients.length,
      category: meal.strCategory,
      cuisine: meal.strArea
    })

    return {
      id: meal.idMeal,
      title: meal.strMeal,
      category: meal.strCategory,
      cuisine: meal.strArea,
      instructions: instructions || 'No detailed instructions available for this recipe.',
      image: meal.strMealThumb,
      tags: meal.strTags?.split(',').map(tag => tag.trim()).filter(tag => tag) || [],
      video: meal.strYoutube,
      ingredients: ingredients,
      source: 'MealDB',
      originalId: meal.idMeal,
      // Add placeholder nutrition data that will be enhanced later
      nutrition: {
        calories: 0,
        protein: 0,
        fat: 0,
        carbs: 0,
        fiber: 0
      }
    }
  }

  transformSpoonacularRecipe(recipe) {
    return {
      id: recipe.id,
      title: recipe.title,
      image: recipe.image,
      category: recipe.dishTypes?.[0] || 'Main Course',
      cuisine: recipe.cuisines?.[0] || 'International',
      instructions: recipe.instructions || recipe.summary,
      ingredients: recipe.extendedIngredients?.map(ing => ({
        id: ing.id,
        name: ing.name,
        measure: ing.measures?.us?.amount + ' ' + ing.measures?.us?.unitShort || ing.amount + ' ' + ing.unit,
        original: ing.original
      })) || [],
      nutrition: recipe.nutrition?.nutrients ? {
        calories: Math.round(recipe.nutrition.nutrients.find(n => n.name === 'Calories')?.amount || 0),
        protein: Math.round(recipe.nutrition.nutrients.find(n => n.name === 'Protein')?.amount || 0),
        fat: Math.round(recipe.nutrition.nutrients.find(n => n.name === 'Fat')?.amount || 0),
        carbs: Math.round(recipe.nutrition.nutrients.find(n => n.name === 'Carbohydrates')?.amount || 0),
        fiber: Math.round(recipe.nutrition.nutrients.find(n => n.name === 'Fiber')?.amount || 0)
      } : null,
      readyInMinutes: recipe.readyInMinutes,
      servings: recipe.servings,
      healthScore: recipe.healthScore,
      pricePerServing: recipe.pricePerServing,
      diets: recipe.diets,
      occasions: recipe.occasions,
      source: 'Spoonacular',
      originalId: recipe.id
    }
  }

  transformEdamamRecipe(recipe) {
    // Create fallback instructions if none are available
    let instructions = 'No instructions available'
    if (recipe.instructionLines && recipe.instructionLines.length > 0) {
      instructions = recipe.instructionLines.join('\n')
    } else if (recipe.ingredientLines && recipe.ingredientLines.length > 0) {
      // Use ingredient lines as a fallback for basic instructions
      instructions = `Ingredients:\n${recipe.ingredientLines.join('\n')}\n\nThis recipe may not have detailed cooking instructions available.`
    }

    // Create fallback ingredients if none are available
    let ingredients = []
    if (recipe.ingredients && recipe.ingredients.length > 0) {
      ingredients = recipe.ingredients.map(ing => ({
        id: ing.foodId,
        name: ing.food,
        measure: ing.quantity + ' ' + ing.measure,
        original: ing.text
      }))
    } else if (recipe.ingredientLines && recipe.ingredientLines.length > 0) {
      // Use ingredient lines as fallback
      ingredients = recipe.ingredientLines.map((line, index) => ({
        id: index,
        name: line,
        measure: '',
        original: line
      }))
    }

    const transformedRecipe = {
      id: recipe.uri,
      title: recipe.label,
      image: recipe.image,
      category: recipe.dishType?.[0] || 'Main Course',
      cuisine: recipe.cuisineType?.[0] || 'International',
      instructions: instructions,
      ingredients: ingredients,
      nutrition: {
        calories: Math.round(recipe.calories || 0),
        protein: Math.round(recipe.totalNutrients?.PROCNT?.quantity || 0),
        fat: Math.round(recipe.totalNutrients?.FAT?.quantity || 0),
        carbs: Math.round(recipe.totalNutrients?.CHOCDF?.quantity || 0),
        fiber: Math.round(recipe.totalNutrients?.FIBTG?.quantity || 0)
      },
      readyInMinutes: recipe.totalTime || 0,
      servings: recipe.yield || 4,
      source: 'Edamam',
      originalId: recipe.uri,
      // Add Edamam-specific fields for recipe cards
      dietLabels: recipe.dietLabels || [],
      healthLabels: recipe.healthLabels || [],
      healthScore: recipe.totalNutrients?.ENERC_KCAL?.quantity ? Math.min(100, Math.round((recipe.totalNutrients.ENERC_KCAL.quantity / 500) * 100)) : 80,
      // Add URL to original recipe source
      url: recipe.url || recipe.shareAs || null
    }

    return transformedRecipe
  }

  transformEdamamFoodRecipe(food) {
    return {
      id: food.foodId,
      title: food.food.label,
      category: food.category,
      instructions: 'No instructions available',
      image: food.food.image,
      ingredients: [{
        name: food.food.label,
        measure: '1 serving',
        original: food.food.label
      }],
      nutrition: {
        calories: Math.round(food.food.nutrients.ENERC_KCAL || 0),
        protein: Math.round(food.food.nutrients.PROCNT || 0),
        fat: Math.round(food.food.nutrients.FAT || 0),
        carbs: Math.round(food.food.nutrients.CHOCDF || 0),
        fiber: Math.round(food.food.nutrients.FIBTG || 0)
      },
      source: 'Edamam Food Database',
      originalId: food.foodId
    }
  }

  getCountryFlag(countryName) {
    const flagMap = {
      'African': '🇿🇦',
      'American': '🇺🇸',
      'British': '🇬🇧',
      'Cajun': '🇺🇸',
      'Caribbean': '🇯🇲',
      'Chinese': '🇨🇳',
      'Eastern European': '🇷🇺',
      'European': '🇪🇺',
      'French': '🇫🇷',
      'German': '🇩🇪',
      'Greek': '🇬🇷',
      'Indian': '🇮🇳',
      'Irish': '🇮🇪',
      'Italian': '🇮🇹',
      'Japanese': '🇯🇵',
      'Jewish': '🇮🇱',
      'Korean': '🇰🇷',
      'Latin American': '🇲🇽',
      'Mediterranean': '🇮🇹',
      'Mexican': '🇲🇽',
      'Middle Eastern': '🇸🇦',
      'Nordic': '🇸🇪',
      'Southern': '🇺🇸',
      'Spanish': '🇪🇸',
      'Thai': '🇹🇭',
      'Vietnamese': '🇻🇳'
    }

    return flagMap[countryName] || '🌍'
  }

  extractIngredients(meal) {
    const ingredients = []

    for (let i = 1; i <= 20; i++) {
      const ingredient = meal[`strIngredient${i}`]
      const measure = meal[`strMeasure${i}`]

      if (ingredient && ingredient.trim() && ingredient.toLowerCase() !== 'null' && ingredient.toLowerCase() !== 'undefined') {
        const cleanIngredient = ingredient.trim()
        const cleanMeasure = measure?.trim() || ''

        ingredients.push({
          id: i,
          name: cleanIngredient,
          measure: cleanMeasure,
          original: `${cleanMeasure} ${cleanIngredient}`.trim()
        })
      }
    }

    console.log('🔄 Extracted ingredients:', {
      count: ingredients.length,
      ingredients: ingredients.map(ing => ing.original)
    })

    return ingredients
  }

  // Utility method to get combined recipe data
  async getRecipeWithNutrition(id, source = 'mealdb') {
    try {
      let recipe

      console.log(`🔍 Getting recipe with ID: ${id} from source: ${source}`)

      if (source === 'mealdb') {
        try {
          // First try to get by ID directly
          recipe = await this.getRecipeByIdMealDB(id)
          console.log('✅ Found MealDB recipe by ID:', recipe.title)
        } catch (error) {
          console.warn('⚠️ Could not fetch MealDB recipe by ID:', error.message)

          // If that fails, try searching by name (extract from ID)
          try {
            const searchTerm = id.replace(/[^a-zA-Z0-9\s]/g, ' ').trim()
            console.log('🔍 Searching MealDB by name:', searchTerm)

            const searchResults = await this.searchRecipesByNameMealDB(searchTerm)
            if (searchResults.length > 0) {
              recipe = searchResults[0] // Take the first result
              console.log('✅ Found MealDB recipe by search:', recipe.title)
            } else {
              console.warn('⚠️ No MealDB recipes found by search')
              return null
            }
          } catch (searchError) {
            console.warn('⚠️ MealDB search also failed:', searchError.message)
            return null
          }
        }
      } else if (source === 'edamam') {
        try {
          recipe = await this.getRecipeByIdEdamam(id)
          console.log('✅ Found Edamam recipe:', recipe.title)
        } catch (error) {
          console.warn('⚠️ Could not fetch Edamam recipe by ID:', error.message)
          return null
        }
      } else {
        console.warn('⚠️ Unsupported source:', source)
        return null
      }

      // For MealDB recipes, try to get nutrition info using ingredients
      if (source === 'mealdb' && recipe?.ingredients && recipe.ingredients.length > 0) {
        try {
          console.log('🔍 Getting nutrition info for MealDB recipe...')

          // Use CalorieNinjas API to get nutrition info
          const ingredientQuery = recipe.ingredients
            .slice(0, 5) // Limit to first 5 ingredients to avoid API limits
            .map(ing => ing.name)
            .join(', ')

          console.log('🔍 Querying nutrition for ingredients:', ingredientQuery)

          const nutrition = await this.getNutritionInfo(ingredientQuery)
          if (nutrition) {
            recipe.nutrition = nutrition
            console.log('✅ Added nutrition data to MealDB recipe')
          } else {
            console.warn('⚠️ No nutrition data returned from CalorieNinjas')
          }
        } catch (error) {
          console.warn('⚠️ Could not fetch nutrition info for MealDB recipe:', error.message)

          // Try Edamam Food Database as fallback
          try {
            console.log('🔍 Trying Edamam Food Database for nutrition...')
            const ingredientList = recipe.ingredients
              .slice(0, 3)
              .map(ing => `${ing.measure} ${ing.name}`)
              .join('\n')

            const nutrition = await this.getNutritionInfoEdamam(ingredientList)
            if (nutrition) {
              recipe.nutrition = nutrition
              console.log('✅ Added nutrition data from Edamam Food Database')
            }
          } catch (edamamError) {
            console.warn('⚠️ Edamam Food Database also failed:', edamamError.message)
          }
        }
      }

      // For Edamam recipes, nutrition info might already be included
      if (source === 'edamam' && recipe?.ingredients && recipe.ingredients.length > 0) {
        try {
          console.log('🔍 Enhancing Edamam nutrition data...')
          const ingredientList = recipe.ingredients
            .slice(0, 3)
            .map(ing => `${ing.measure} ${ing.name}`)
            .join('\n')

          const nutrition = await this.getNutritionInfoEdamam(ingredientList)
          if (nutrition) {
            recipe.nutrition = nutrition
            console.log('✅ Enhanced Edamam nutrition data')
          }
        } catch (error) {
          console.warn('⚠️ Could not enhance Edamam nutrition data:', error.message)
        }
      }

      console.log('✅ Recipe with nutrition ready:', {
        id: recipe.id,
        title: recipe.title,
        source: recipe.source,
        hasInstructions: !!recipe.instructions,
        hasIngredients: !!recipe.ingredients?.length,
        hasNutrition: !!recipe.nutrition,
        nutritionCalories: recipe.nutrition?.calories || 'N/A'
      })

      return recipe
    } catch (error) {
      console.error('❌ Error getting recipe with nutrition:', error)
      return null
    }
  }

  // Edamam API Methods
  async searchRecipesEdamam(query, maxResults = 20) {
    try {
      if (!this.edamamSearchAppId || !this.edamamSearchApiKey) {
        console.warn('⚠️ Edamam search API keys not configured, skipping search')
        return []
      }

      console.log('🔍 Searching Edamam for:', query)

      const response = await axios.get(`${this.edamamBase}/recipes/v2`, {
        params: {
          type: 'public',
          q: query,
          app_id: this.edamamSearchAppId,
          app_key: this.edamamSearchApiKey,
          field: [
            'uri', 'label', 'image', 'images', 'source', 'url', 'shareAs',
            'yield', 'dietLabels', 'healthLabels', 'cautions', 'ingredientLines',
            'ingredients', 'calories', 'totalWeight', 'totalNutrients', 'totalDaily',
            'digest', 'instructionLines', 'dishType', 'cuisineType', 'mealType', 'totalTime'
          ].join(',')
        },
        timeout: 10000
      })

      if (response.data?.hits && response.data.hits.length > 0) {
        const recipes = response.data.hits
          .slice(0, maxResults)
          .map(hit => this.transformEdamamRecipe(hit.recipe))
          .filter(recipe => recipe !== null)

        console.log('✅ Edamam search returned', recipes.length, 'recipes')
        return recipes
      } else {
        console.warn('⚠️ Edamam search returned no results for:', query)
        return []
      }
    } catch (error) {
      console.error('❌ Edamam search failed:', error.message)
      if (error.response?.status === 401) {
        console.error('❌ Edamam authentication failed - check API keys')
      } else if (error.response?.status === 429) {
        console.error('❌ Edamam rate limit exceeded')
      }
      return []
    }
  }

  async getRecipeByIdEdamam(id) {
    try {
      if (!this.edamamSearchAppId || !this.edamamSearchApiKey) {
        console.warn('⚠️ Edamam search API keys not configured, skipping recipe lookup')
        return null
      }

      console.log('🔍 Getting Edamam recipe by ID:', id)

      const response = await axios.get(`${this.edamamBase}/recipes/v2/by-uri`, {
        params: {
          type: 'public',
          uri: id,
          app_id: this.edamamSearchAppId,
          app_key: this.edamamSearchApiKey,
          field: [
            'uri', 'label', 'image', 'images', 'source', 'url', 'shareAs',
            'yield', 'dietLabels', 'healthLabels', 'cautions', 'ingredientLines',
            'ingredients', 'calories', 'totalWeight', 'totalNutrients', 'totalDaily',
            'digest', 'instructionLines', 'dishType', 'cuisineType', 'mealType', 'totalTime'
          ].join(',')
        },
        timeout: 10000
      })

      if (response.data?.hits && response.data.hits.length > 0) {
        const recipe = this.transformEdamamRecipe(response.data.hits[0].recipe)
        console.log('✅ Found Edamam recipe:', recipe.title)
        return recipe
      } else {
        console.warn('⚠️ Edamam recipe not found for ID:', id)
        return null
      }
    } catch (error) {
      console.error('❌ Edamam recipe lookup failed:', error.message)
      return null
    }
  }

  async getNutritionInfoEdamam(ingredients) {
    try {
      if (!this.edamamFoodDbAppId || !this.edamamFoodDbApiKey) {
        console.warn('⚠️ Edamam Food Database API keys not configured, skipping nutrition lookup')
        return null
      }

      console.log('🔍 Getting nutrition info from Edamam for:', ingredients)

      const response = await axios.get(`${this.edamamBase}/food-database/v2/parser`, {
        params: {
          ingr: ingredients,
          app_id: this.edamamFoodDbAppId,
          app_key: this.edamamFoodDbApiKey
        },
        timeout: 10000
      })

      if (response.data?.parsed && response.data.parsed.length > 0) {
        const food = response.data.parsed[0]
        const nutrition = food.food.nutrients

        console.log('✅ Edamam nutrition info found:', {
          name: food.food.label,
          calories: nutrition.ENERC_KCAL || 0,
          protein: nutrition.PROCNT || 0,
          fat: nutrition.FAT || 0,
          carbs: nutrition.CHOCDF || 0
        })

        return {
          calories: Math.round(nutrition.ENERC_KCAL || 0),
          protein: Math.round(nutrition.PROCNT || 0),
          fat: Math.round(nutrition.FAT || 0),
          carbs: Math.round(nutrition.CHOCDF || 0),
          fiber: Math.round(nutrition.FIBTG || 0),
          sugar: Math.round(nutrition.SUGAR || 0)
        }
      } else {
        console.warn('⚠️ No nutrition data found in Edamam for:', ingredients)
        return null
      }
    } catch (error) {
      console.error('❌ Edamam nutrition lookup failed:', error.message)
      return null
    }
  }
}

export default new RecipeAPI()
