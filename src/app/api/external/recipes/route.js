import recipeAPI from '@/lib/recipeAPI.js'
import nutritionAPI from '@/lib/nutritionAPI.js'

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url)
    const source = searchParams.get('source') || 'mealdb'
    const query = searchParams.get('query')
    const category = searchParams.get('category')
    const cuisine = searchParams.get('cuisine')
    const ingredient = searchParams.get('ingredient')
    const id = searchParams.get('id')
    const diet = searchParams.get('diet')
    const nutrition = searchParams.get('nutrition')
    const number = parseInt(searchParams.get('number')) || 20

    // Validate source
    if (!['all','mealdb', 'edamam'].includes(source)) {
      return Response.json(
        { error: 'Invalid source. Supported sources: mealdb, edamam, all' },
        { status: 400 }
      )
    }

    let recipes = []

    if (id) {
      // Get single recipe by ID
      const recipe = await recipeAPI.getRecipeWithNutrition(id, source)
      return Response.json(recipe)
    }

    // Handle multiple sources
    if (source === 'all') {
      // Get random recipes from both sources and combine
      const promises = []

      if (query || category || cuisine || ingredient) {
        // If specific filters, try both APIs with combined filtering logic
        promises.push(
          (async () => {
            try {
              let mealdbRecipes = []
              if (query) {
                mealdbRecipes = await recipeAPI.searchRecipesByNameMealDB(query)
              } else if (ingredient) {
                mealdbRecipes = await recipeAPI.searchByIngredientMealDB(ingredient)
              } else if (category) {
                mealdbRecipes = await recipeAPI.getRecipesByCategoryMealDB(category)
              } else if (cuisine) {
                mealdbRecipes = await recipeAPI.getRecipesByAreaMealDB(cuisine)
              }

              // Apply additional filters
              if (mealdbRecipes.length > 0) {
                // Helper function to apply filter with fallback
                const applyFilter = (filterFn, filterName) => {
                  try {
                    const filtered = filterFn()
                    if (filtered.length === 0) {
                      console.warn(`No recipes matched ${filterName} filter, keeping original results`)
                      return mealdbRecipes
                    }
                    return filtered
                  } catch (error) {
                    console.warn(`Error applying ${filterName} filter:`, error.message)
                    return mealdbRecipes
                  }
                }

                if (category && !query && !ingredient) {
                  mealdbRecipes = applyFilter(() =>
                    mealdbRecipes.filter(recipe =>
                      recipe.category?.toLowerCase().includes(category.toLowerCase())
                    ), 'category'
                  )
                }
                if (cuisine && !query && !ingredient) {
                  mealdbRecipes = applyFilter(() =>
                    mealdbRecipes.filter(recipe =>
                      recipe.cuisine?.toLowerCase().includes(cuisine.toLowerCase())
                    ), 'cuisine'
                  )
                }
                if (ingredient && !query) {
                  mealdbRecipes = applyFilter(() =>
                    mealdbRecipes.filter(recipe =>
                      recipe.ingredients?.some(ing =>
                        ing.name.toLowerCase().includes(ingredient.toLowerCase())
                      )
                    ), 'ingredient'
                  )
                }
              }
              return mealdbRecipes
            } catch (error) {
              console.warn('MealDB search failed:', error.message)
              return []
            }
          })()
        )

        promises.push(
          (async () => {
            try {
              let edamamRecipes = []
              if (query) {
                edamamRecipes = await recipeAPI.searchRecipesEdamam(query)
              } else if (ingredient) {
                edamamRecipes = await recipeAPI.searchRecipesEdamam(ingredient)
              } else {
                edamamRecipes = await recipeAPI.searchRecipesEdamam(query || 'recipe')
              }

              // Apply additional filters
              if (edamamRecipes.length > 0) {
                // Helper function to apply filter with fallback
                const applyFilter = (filterFn, filterName) => {
                  try {
                    const filtered = filterFn()
                    if (filtered.length === 0) {
                      console.warn(`No recipes matched ${filterName} filter, keeping original results`)
                      return edamamRecipes
                    }
                    return filtered
                  } catch (error) {
                    console.warn(`Error applying ${filterName} filter:`, error.message)
                    return edamamRecipes
                  }
                }

                if (category && !query) {
                  edamamRecipes = applyFilter(() =>
                    edamamRecipes.filter(recipe =>
                      recipe.category?.toLowerCase().includes(category.toLowerCase())
                    ), 'category'
                  )
                }
                if (cuisine && !query) {
                  edamamRecipes = applyFilter(() =>
                    edamamRecipes.filter(recipe =>
                      recipe.cuisine?.toLowerCase().includes(cuisine.toLowerCase())
                    ), 'cuisine'
                  )
                }
                if (ingredient && !query) {
                  edamamRecipes = applyFilter(() =>
                    edamamRecipes.filter(recipe =>
                      recipe.ingredients?.some(ing =>
                        ing.name.toLowerCase().includes(ingredient.toLowerCase())
                      )
                    ), 'ingredient'
                  )
                }
              }
              return edamamRecipes
            } catch (error) {
              console.warn('Edamam search failed:', error.message)
              // If Edamam is rate-limited, return empty array
              if (error.response?.status === 429) {
                console.warn('Edamam API rate limit exceeded, returning empty array')
                return []
              }
              return []
            }
          })()
        )
      } else {
        // Get random recipes from both sources
        promises.push(
          recipeAPI.getRandomRecipesMealDB(Math.ceil(number / 2))
        )
        promises.push(
          recipeAPI.searchRecipesEdamam('popular recipes').then(recipes => recipes.slice(0, Math.ceil(number / 2))).catch(error => {
            console.warn('Edamam random search failed:', error.message)
            return []
          })
        )
      }

      const results = await Promise.allSettled(promises)

      const allRecipes = []
      results.forEach(result => {
        if (result.status === 'fulfilled') {
          const data = Array.isArray(result.value) ? result.value : [result.value]
          allRecipes.push(...data.filter(recipe => recipe !== null))
        }
      })

      // Remove duplicates and apply filters
      recipes = removeDuplicateRecipes(allRecipes)

      console.log('🔄 All sources deduplication:', {
        before: allRecipes.length,
        after: recipes.length,
        removed: allRecipes.length - recipes.length
      })

    } else if (source === 'mealdb') {
      // Start with a base set of recipes
      let baseRecipes = []

      try {
        if (query || category || cuisine || ingredient) {
          // If any specific filter is applied, start with search results
          if (query) {
            baseRecipes = await recipeAPI.searchRecipesByNameMealDB(query)
          } else if (ingredient) {
            baseRecipes = await recipeAPI.searchByIngredientMealDB(ingredient)
          } else if (category) {
            baseRecipes = await recipeAPI.getRecipesByCategoryMealDB(category)
          } else if (cuisine) {
            baseRecipes = await recipeAPI.getRecipesByAreaMealDB(cuisine)
          }

          // Apply additional filters to the base results
          if (baseRecipes.length > 0) {
            // Helper function to apply filter with fallback
            const applyFilter = (filterFn, filterName) => {
              try {
                const filtered = filterFn()
                if (filtered.length === 0) {
                  console.warn(`No recipes matched ${filterName} filter, keeping original results`)
                  return baseRecipes
                }
                return filtered
              } catch (error) {
                console.warn(`Error applying ${filterName} filter:`, error.message)
                return baseRecipes
              }
            }

            if (category && !query && !ingredient) {
              baseRecipes = applyFilter(() =>
                baseRecipes.filter(recipe =>
                  recipe.category?.toLowerCase().includes(category.toLowerCase())
                ), 'category'
              )
            }
            if (cuisine && !query && !ingredient) {
              baseRecipes = applyFilter(() =>
                baseRecipes.filter(recipe =>
                  recipe.cuisine?.toLowerCase().includes(cuisine.toLowerCase())
                ), 'cuisine'
              )
            }
            if (ingredient && !query) {
              baseRecipes = applyFilter(() =>
                baseRecipes.filter(recipe =>
                  recipe.ingredients?.some(ing =>
                    ing.name.toLowerCase().includes(ingredient.toLowerCase())
                  )
                ), 'ingredient'
              )
            }
          }
        } else {
          // Get random recipes from MealDB
          baseRecipes = await recipeAPI.getRandomRecipesMealDB(number)
        }

        recipes = baseRecipes
      } catch (error) {
        console.error('Error fetching from MealDB:', error.message)
        // Return empty array instead of crashing
        recipes = []
      }
    } else if (source === 'edamam') {
      // Start with a base set of recipes
      let baseRecipes = []

      try {
        if (query || category || cuisine || ingredient) {
          // If any specific filter is applied, start with search results
          if (query) {
            console.log('🔍 Searching Edamam for query:', query)
            baseRecipes = await recipeAPI.searchRecipesEdamam(query)
          } else if (ingredient) {
            console.log('🔍 Searching Edamam for ingredient:', ingredient)
            baseRecipes = await recipeAPI.searchRecipesEdamam(ingredient)
          } else {
            // For category, cuisine, or other filters, we can use general search
            const searchTerm = query || ingredient || category || cuisine || 'popular recipes'
            console.log('🔍 Searching Edamam with fallback term:', searchTerm)
            baseRecipes = await recipeAPI.searchRecipesEdamam(searchTerm)
          }

          console.log('🔍 Edamam search returned', baseRecipes.length, 'recipes')

          // Apply additional filters to the base results
          if (baseRecipes.length > 0) {
            // Helper function to apply filter with fallback
            const applyFilter = (filterFn, filterName) => {
              try {
                const filtered = filterFn()
                if (filtered.length === 0) {
                  console.warn(`No recipes matched ${filterName} filter, keeping original results`)
                  return baseRecipes
                }
                return filtered
              } catch (error) {
                console.warn(`Error applying ${filterName} filter:`, error.message)
                return baseRecipes
              }
            }

            if (category && !query) {
              baseRecipes = applyFilter(() =>
                baseRecipes.filter(recipe =>
                  recipe.category?.toLowerCase().includes(category.toLowerCase())
                ), 'category'
              )
            }
            if (cuisine && !query) {
              baseRecipes = applyFilter(() =>
                baseRecipes.filter(recipe =>
                  recipe.cuisine?.toLowerCase().includes(cuisine.toLowerCase())
                ), 'cuisine'
              )
            }
            if (ingredient && !query) {
              baseRecipes = applyFilter(() =>
                baseRecipes.filter(recipe =>
                  recipe.ingredients?.some(ing =>
                    ing.name.toLowerCase().includes(ingredient.toLowerCase())
                  )
                ), 'ingredient'
              )
            }
          }
        } else {
          // Get random recipes from Edamam by searching for common terms
          console.log('🔍 Getting random Edamam recipes with fallback search terms')
          const fallbackTerms = ['popular recipes', 'recipe', 'food', 'dish', 'meal', 'cooking']
          let baseRecipes = []

          for (const term of fallbackTerms) {
            try {
              console.log('🔍 Trying fallback term:', term)
              const searchResults = await recipeAPI.searchRecipesEdamam(term)
              if (searchResults.length > 0) {
                baseRecipes = searchResults.slice(0, number) // Limit to requested number
                console.log('✅ Found', baseRecipes.length, 'recipes with term:', term)
                break
              }
            } catch (error) {
              console.warn('⚠️ Fallback search failed for term:', term, error.message)
              continue
            }
          }

          if (baseRecipes.length === 0) {
            console.warn('⚠️ No recipes found with any fallback term, returning empty array')
            baseRecipes = []
          }
        }

        console.log('🔍 Final Edamam recipes count:', baseRecipes.length)
        recipes = baseRecipes
      } catch (error) {
        console.error('❌ Error fetching from Edamam:', error.message)
        console.error('❌ Full error:', error)
        // If Edamam is rate-limited (429), skip it
        if (error.response?.status === 429) {
          console.warn('Edamam API rate limit exceeded, returning empty array')
          recipes = []
        } else if (error.response?.status === 401) {
          console.warn('Edamam API authentication failed - check API keys')
          recipes = []
        } else if (error.response?.status === 403) {
          console.warn('Edamam API access forbidden - check API permissions')
          recipes = []
        } else {
          // Return empty array instead of crashing
          console.warn('Edamam API failed, returning empty results')
          recipes = []
        }
      }
    }

    // Apply nutrition filters if specified
    if (nutrition && recipes.length > 0) {
      recipes = await applyNutritionFilters(recipes, nutrition)
    }

    // Limit results
    recipes = recipes.slice(0, number)

    return Response.json({
      recipes,
      source: source === 'all' ? 'multiple' : source,
      count: recipes.length,
      total: recipes.length,
      filters: {
        query,
        category,
        cuisine,
        ingredient,
        diet,
        nutrition
      },
      debug: {
        edamamSearchAttempted: source === 'edamam' || source === 'all',
        edamamResults: recipes.filter(r => r.source === 'Edamam').length,
        mealdbResults: recipes.filter(r => r.source === 'MealDB').length
      }
    })
  } catch (error) {
    console.error('Error fetching recipes from external APIs:', error)
    return Response.json(
      {
        recipes: [],
        source: source === 'all' ? 'multiple' : source,
        count: 0,
        total: 0,
        filters: {
          query,
          category,
          cuisine,
          ingredient,
        },
        error: 'Failed to fetch recipes from external APIs',
        debug: {
          edamamSearchAttempted: source === 'edamam' || source === 'all',
          errorMessage: error.message,
          sourceRequested: source
        }
      },
      { status: 200 }
    )
  }
}

// Helper function to remove duplicate recipes
function removeDuplicateRecipes(recipes) {
  const seen = new Map()

  return recipes.filter(recipe => {
    // Create a unique identifier combining multiple fields
    const identifier = `${recipe.source}-${recipe.id}-${recipe.title?.toLowerCase()}`

    if (seen.has(identifier)) {
      console.log('🔄 Removing duplicate recipe:', recipe.title, 'from', recipe.source)
      return false
    }

    seen.set(identifier, true)
    return true
  })
}

// Helper function to apply nutrition filters
async function applyNutritionFilters(recipes, nutritionFilter) {
  const filteredRecipes = []

  for (const recipe of recipes) {
    let includeRecipe = true

    // Get nutrition data if not already present
    if (!recipe.nutrition) {
      try {
        const nutrition = await nutritionAPI.getNutritionInfoCombined(recipe.title)
        if (nutrition) {
          recipe.nutrition = nutrition
        }
      } catch (error) {
        console.warn('Could not get nutrition data for:', recipe.title)
      }
    }

    if (recipe.nutrition) {
      const { calories = 0, protein = 0, carbs = 0, fat = 0, fiber = 0, sugar = 0 } = recipe.nutrition

      switch (nutritionFilter) {
        case 'high-protein':
          includeRecipe = protein >= 15
          break
        case 'low-calorie':
          includeRecipe = calories < 300
          break
        case 'high-fiber':
          includeRecipe = fiber >= 5
          break
        case 'low-sugar':
          includeRecipe = sugar <= 5
          break
        default:
          includeRecipe = true
      }
    }

    if (includeRecipe) {
      filteredRecipes.push(recipe)
    }
  }

  return filteredRecipes
}
