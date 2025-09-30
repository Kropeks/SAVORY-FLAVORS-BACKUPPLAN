import { query, queryOne, getConnection } from '../../../lib/db';
import { auth } from '@/auth';

export default async function handler(req, res) {
  // Handle GET requests
  if (req.method === 'GET') {
    try {
      const { category, cuisine, search, page = 1, limit = 12 } = req.query;
      const offset = (parseInt(page) - 1) * parseInt(limit);
      const params = [];
      let whereClause = 'WHERE r.isPublic = 1';

      if (category) {
        whereClause += ' AND c.name = ?';
        params.push(category);
      }

      if (cuisine) {
        whereClause += ' AND cu.name = ?';
        params.push(cuisine);
      }

      if (search) {
        whereClause += ' AND (r.title LIKE ? OR r.description LIKE ?)';
        const searchTerm = `%${search}%`;
        params.push(searchTerm, searchTerm);
      }

      // Get paginated recipes
      const recipes = await query(
        `SELECT r.*, u.name as authorName, c.name as categoryName, cu.name as cuisineName
         FROM recipes r
         LEFT JOIN users u ON r.userId = u.id
         LEFT JOIN categories c ON r.categoryId = c.id
         LEFT JOIN cuisines cu ON r.cuisineId = cu.id
         ${whereClause}
         ORDER BY r.createdAt DESC
         LIMIT ? OFFSET ?`,
        [...params, parseInt(limit), offset]
      );

      // Get total count for pagination
      const countResult = await queryOne(
        `SELECT COUNT(r.id) as total
         FROM recipes r
         LEFT JOIN categories c ON r.categoryId = c.id
         LEFT JOIN cuisines cu ON r.cuisineId = cu.id
         ${whereClause}`,
        params
      );

      const total = countResult ? countResult.total : 0;

      res.status(200).json({
        recipes,
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(total / parseInt(limit))
        }
      });
    } catch (error) {
      console.error('Error fetching recipes:', error);
      res.status(500).json({
        error: 'Failed to fetch recipes',
        message: error.message
      });
    }
  } 
  // Handle POST requests for creating new recipes
  else if (req.method === 'POST') {
    try {
      const session = await auth(req);
      if (!session?.user) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const {
        title,
        description,
        prepTime,
        cookTime,
        servings,
        difficulty,
        category,
        cuisine,
        ingredients,
        instructions,
        imageUrl,
        tags = [],
        isExternal = false,
        externalSource = null,
        externalId = null
      } = req.body;

      // Start a transaction
      const connection = await getConnection();
      await connection.beginTransaction();

      try {
        // First, get or create category
        let [categoryRow] = await query(
          'SELECT id FROM categories WHERE name = ?',
          [category]
        );

        if (!categoryRow) {
          const [result] = await query(
            'INSERT INTO categories (name, slug, description) VALUES (?, ?, ?)',
            [category, category.toLowerCase().replace(/\s+/g, '-'), '']
          );
          categoryRow = { id: result.insertId };
        }

        // Get or create cuisine
        let [cuisineRow] = await query(
          'SELECT id FROM cuisines WHERE name = ?',
          [cuisine]
        );

        if (!cuisineRow) {
          const [result] = await query(
            'INSERT INTO cuisines (name, description) VALUES (?, ?)',
            [cuisine, '']
          );
          cuisineRow = { id: result.insertId };
        }

        // Insert the recipe
        const [recipeResult] = await query(
          `INSERT INTO recipes (
            title, description, prepTime, cookTime, servings, difficulty,
            categoryId, cuisineId, userId, imageUrl, isExternal, externalSource, externalId
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            title,
            description,
            prepTime,
            cookTime,
            servings,
            difficulty,
            categoryRow.id,
            cuisineRow.id,
            session.user.id,
            imageUrl,
            isExternal ? 1 : 0,
            externalSource,
            externalId
          ]
        );

        const recipeId = recipeResult.insertId;

        // Insert ingredients
        if (ingredients && ingredients.length > 0) {
          for (const ing of ingredients) {
            await query(
              `INSERT INTO ingredients (
                recipeId, name, amount, unit, notes
              ) VALUES (?, ?, ?, ?, ?)`,
              [recipeId, ing.name, ing.amount, ing.unit || '', ing.notes || '']
            );
          }
        }

        // Insert instructions
        if (instructions && instructions.length > 0) {
          for (const [index, inst] of instructions.entries()) {
            await query(
              `INSERT INTO instructions (
                recipeId, stepNumber, description
              ) VALUES (?, ?, ?)`,
              [recipeId, index + 1, inst.instruction || inst]
            );
          }
        }

        // Insert tags
        if (tags && tags.length > 0) {
          for (const tagName of tags) {
            // Get or create tag
            let [tag] = await query('SELECT id FROM tags WHERE name = ?', [tagName]);
            if (!tag) {
              const [result] = await query(
                'INSERT INTO tags (name) VALUES (?)',
                [tagName]
              );
              tag = { id: result.insertId };
            }

            // Link tag to recipe
            await query(
              'INSERT INTO recipe_tags (recipeId, tagId) VALUES (?, ?)',
              [recipeId, tag.id]
            );
          }
        }

        await connection.commit();
        
        res.status(201).json({
          success: true,
          recipeId,
          message: 'Recipe created successfully'
        });
      } catch (error) {
        await connection.rollback();
        throw error;
      }
    } catch (error) {
      console.error('Error creating recipe:', error);
      res.status(500).json({
        error: 'Failed to create recipe',
        message: error.message
      });
    }
  } 
  // Handle unsupported methods
  else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}
