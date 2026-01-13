const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const geminiService = require('../services/gemini.service');
const validator = require('validator');

// Get all produce (with filters)
exports.getAllProduce = async (req, res) => {
  try {
    const {
      category,
      city,
      state,
      country,
      minPrice,
      maxPrice,
      isOrganic,
      isAvailable,
      farmerId,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = 1,
      limit = 20
    } = req.query;

    // Build filter
    const filter = {
      isAvailable: isAvailable !== 'false',
      scamRiskScore: { lt: 70 } // Hide high-risk listings
    };

    if (category) filter.category = category;
    if (city) filter.city = { contains: city, mode: 'insensitive' };
    if (state) filter.state = { contains: state, mode: 'insensitive' };
    if (country) filter.country = { contains: country, mode: 'insensitive' };
    if (minPrice || maxPrice) {
      filter.pricePerUnit = {};
      if (minPrice) filter.pricePerUnit.gte = parseFloat(minPrice);
      if (maxPrice) filter.pricePerUnit.lte = parseFloat(maxPrice);
    }
    if (isOrganic === 'true') filter.isOrganic = true;
    if (farmerId) filter.farmerId = farmerId;
    
    if (search) {
      filter.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { variety: { contains: search, mode: 'insensitive' } }
      ];
    }

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const take = parseInt(limit);

    // Get produce with farmer details
    const [produce, total] = await Promise.all([
      prisma.produce.findMany({
        where: filter,
        include: {
          farmer: {
            select: {
              id: true,
              name: true,
              farmName: true,
              city: true,
              state: true,
              trustScore: true,
              profileImage: true
            }
          }
        },
        orderBy: { [sortBy]: sortOrder },
        skip,
        take
      }),
      prisma.produce.count({ where: filter })
    ]);

    res.status(200).json({
      status: 'success',
      data: { produce, total, page: parseInt(page), limit: take, pages: Math.ceil(total / take) }
    });
  } catch (error) {
    console.error('Get produce error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching produce'
    });
  }
};

// Get single produce
exports.getProduce = async (req, res) => {
  try {
    const { id } = req.params;

    const produce = await prisma.produce.findUnique({
      where: { id },
      include: {
        farmer: {
          select: {
            id: true,
            name: true,
            farmName: true,
            farmLocation: true,
            city: true,
            state: true,
            country: true,
            phone: true,
            yearsOfExperience: true,
            certification: true,
            trustScore: true,
            profileImage: true
          }
        },
        reviews: {
          include: {
            reviewer: {
              select: {
                id: true,
                name: true,
                businessName: true,
                profileImage: true
              }
            }
          },
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!produce) {
      return res.status(404).json({
        status: 'fail',
        message: 'Produce not found'
      });
    }

    res.status(200).json({
      status: 'success',
      data: { produce }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
};

// Create produce listing with scam detection
exports.createProduce = async (req, res) => {
  try {
    const {
      name,
      description,
      category,
      variety,
      quantity,
      unit,
      pricePerUnit,
      availableFrom,
      availableTo,
      isOrganic,
      isFresh,
      harvestDate,
      grade,
      farmLocation,
      city,
      state,
      country,
      images
    } = req.body;

    // Validate required fields
    if (!name || !category || !quantity || !unit || !pricePerUnit || 
        !availableFrom || !farmLocation || !city || !state || !country) {
      return res.status(400).json({
        status: 'fail',
        message: 'Please provide all required fields'
      });
    }

    // Validate category
    const validCategories = Object.keys(prisma.ProduceCategory);
    if (!validCategories.includes(category)) {
      return res.status(400).json({
        status: 'fail',
        message: 'Invalid produce category'
      });
    }

    // Prepare data for scam detection
    const scamDetectionData = {
      listing: {
        name,
        description,
        category,
        pricePerUnit,
        quantity,
        unit,
        location: `${city}, ${state}, ${country}`,
        farmerId: req.user.id,
        farmerType: req.user.type
      },
      farmer: {
        id: req.user.id,
        type: req.user.type,
        trustScore: req.user.trustScore || 100
      }
    };

    // Run scam detection
    const scamAnalysis = await geminiService.detectScam(scamDetectionData);
    
    // If high risk, flag for review
    const requiresReview = scamAnalysis.riskLevel === 'high' || scamAnalysis.riskLevel === 'critical';
    const isFlagged = requiresReview || scamAnalysis.isPotentialScam;

    // Create produce with scam analysis
    const produce = await prisma.produce.create({
      data: {
        name,
        description,
        category,
        variety,
        quantity: parseFloat(quantity),
        unit,
        pricePerUnit: parseFloat(pricePerUnit),
        availableFrom: new Date(availableFrom),
        availableTo: availableTo ? new Date(availableTo) : null,
        isOrganic: isOrganic === true || isOrganic === 'true',
        isFresh: isFresh !== false && isFresh !== 'false',
        harvestDate: harvestDate ? new Date(harvestDate) : null,
        grade,
        farmLocation,
        city,
        state,
        country,
        images: Array.isArray(images) ? images : [],
        farmerId: req.user.id,
        scamRiskScore: scamAnalysis.riskScore,
        scamIndicators: scamAnalysis.detectedRedFlags,
        isAvailable: !isFlagged,
        isVerified: !isFlagged,
        metadata: { scamAnalysis, analyzedAt: new Date() }
      },
      include: {
        farmer: {
          select: {
            id: true,
            name: true,
            farmName: true,
            city: true,
            state: true,
            trustScore: true
          }
        }
      }
    });

    // Update farmer's risk score if flagged
    if (isFlagged) {
      await prisma.user.update({
        where: { id: req.user.id },
        data: {
          riskScore: { increment: 10 },
          trustScore: { decrement: 5 }
        }
      });

      // Create notification for admin review
      await prisma.notification.create({
        data: {
          userId: req.user.id,
          type: 'SCAM_ALERT',
          title: 'Listing Flagged for Review',
          message: `Your listing "${name}" has been flagged for review due to potential scam indicators.`,
          data: {
            produceId: produce.id,
            riskLevel: scamAnalysis.riskLevel,
            indicators: scamAnalysis.detectedRedFlags
          }
        }
      });
    }

    // Get price prediction for this produce
    const pricePredictionData = {
      name,
      category,
      variety: variety || 'Standard',
      city,
      state,
      country,
      grade: grade || 'B',
      isOrganic: produce.isOrganic,
      harvestDate: harvestDate || new Date().toISOString(),
      quantity: `${quantity} ${unit}`,
      season: getCurrentSeason(),
      marketPrices: 'No recent data',
      historicalTrends: 'No historical data',
      demandLevel: 'MEDIUM',
      supplyLevel: 'MEDIUM',
      weather: 'Normal'
    };

    const pricePrediction = await geminiService.predictPrice(pricePredictionData);
    
    // Update produce with price prediction
    await prisma.produce.update({
      where: { id: produce.id },
      data: {
        predictedPrice: pricePrediction.predictedPrice,
        qualityScore: pricePrediction.confidenceScore,
        lastAnalyzed: new Date(),
        metadata: {
          ...produce.metadata,
          pricePrediction,
          predictedAt: new Date()
        }
      }
    });

    // Create market trend record
    await prisma.marketTrend.create({
      data: {
        produceName: name,
        category,
        region: `${city}, ${state}`,
        currentPrice: parseFloat(pricePerUnit),
        avgPrice: pricePrediction.predictedPrice,
        minPrice: pricePrediction.priceRange.min,
        maxPrice: pricePrediction.priceRange.max,
        priceChange: 0,
        demandLevel: 'MEDIUM',
        supplyLevel: 'MEDIUM',
        trend: pricePrediction.seasonalTrend.toUpperCase(),
        factors: pricePrediction.keyFactors,
        prediction: pricePrediction,
        date: new Date()
      }
    });

    const response = {
      ...produce,
      scamAnalysis,
      pricePrediction,
      warning: isFlagged ? 'Listing flagged for admin review' : null
    };

    res.status(201).json({
      status: 'success',
      data: { produce: response }
    });
  } catch (error) {
    console.error('Create produce error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error creating produce listing'
    });
  }
};

// Update produce
exports.updateProduce = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check ownership
    const produce = await prisma.produce.findUnique({
      where: { id },
      select: { farmerId: true }
    });

    if (!produce) {
      return res.status(404).json({
        status: 'fail',
        message: 'Produce not found'
      });
    }

    if (produce.farmerId !== req.user.id && req.user.type !== 'ADMIN') {
      return res.status(403).json({
        status: 'fail',
        message: 'Not authorized to update this listing'
      });
    }

    // Update produce
    const updatedProduce = await prisma.produce.update({
      where: { id },
      data: {
        ...req.body,
        updatedAt: new Date()
      },
      include: {
        farmer: {
          select: {
            id: true,
            name: true,
            farmName: true,
            city: true,
            state: true,
            trustScore: true
          }
        }
      }
    });

    res.status(200).json({
      status: 'success',
      data: { produce: updatedProduce }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
};

// Delete produce
exports.deleteProduce = async (req, res) => {
  try {
    const { id } = req.params;

    // Check ownership
    const produce = await prisma.produce.findUnique({
      where: { id },
      select: { farmerId: true }
    });

    if (!produce) {
      return res.status(404).json({
        status: 'fail',
        message: 'Produce not found'
      });
    }

    if (produce.farmerId !== req.user.id && req.user.type !== 'ADMIN') {
      return res.status(403).json({
        status: 'fail',
        message: 'Not authorized to delete this listing'
      });
    }

    await prisma.produce.delete({
      where: { id }
    });

    res.status(200).json({
      status: 'success',
      message: 'Produce listing deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
};

// Get price predictions for produce
exports.getPricePredictions = async (req, res) => {
  try {
    const { produceName, category, city, state, days = 30 } = req.query;

    const filter = {};
    if (produceName) filter.produceName = { contains: produceName, mode: 'insensitive' };
    if (category) filter.category = category;
    if (city) filter.city = { contains: city, mode: 'insensitive' };
    if (state) filter.state = { contains: state, mode: 'insensitive' };

    // Get historical predictions
    const predictions = await prisma.pricePrediction.findMany({
      where: filter,
      orderBy: { predictionDate: 'desc' },
      take: parseInt(days)
    });

    // If no predictions, generate new one
    if (predictions.length === 0 && produceName && city && state) {
      const predictionData = {
        name: produceName,
        category: category || 'OTHER',
        city,
        state,
        country: 'India',
        grade: 'B',
        isOrganic: false,
        harvestDate: new Date().toISOString(),
        quantity: '100 kg',
        season: getCurrentSeason(),
        marketPrices: 'No recent data',
        historicalTrends: 'No historical data',
        demandLevel: 'MEDIUM',
        supplyLevel: 'MEDIUM',
        weather: 'Normal'
      };

      const newPrediction = await geminiService.predictPrice(predictionData);
      
      // Save prediction
      const savedPrediction = await prisma.pricePrediction.create({
        data: {
          produceName,
          category: category || 'OTHER',
          city,
          state,
          country: 'India',
          currentPrice: newPrediction.predictedPrice * 0.9,
          predictedPrice: newPrediction.predictedPrice,
          confidenceScore: newPrediction.confidenceScore,
          predictionDate: new Date(),
          predictedForDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          season: getCurrentSeason(),
          demandTrend: 'MEDIUM',
          supplyTrend: 'MEDIUM',
          weatherImpact: 0,
          marketTrends: newPrediction.keyFactors,
          historicalData: [],
          analysisResult: newPrediction,
          reasoning: newPrediction.marketAnalysis
        }
      });

      predictions.push(savedPrediction);
    }

    res.status(200).json({
      status: 'success',
      data: { predictions }
    });
  } catch (error) {
    console.error('Price predictions error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching price predictions'
    });
  }
};

// Get market trends
exports.getMarketTrends = async (req, res) => {
  try {
    const { category, region, days = 30 } = req.query;

    const filter = {};
    if (category) filter.category = category;
    if (region) filter.region = { contains: region, mode: 'insensitive' };

    const trends = await prisma.marketTrend.findMany({
      where: filter,
      orderBy: { date: 'desc' },
      take: parseInt(days)
    });

    res.status(200).json({
      status: 'success',
      data: { trends }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
};

// Helper function to get current season
function getCurrentSeason() {
  const month = new Date().getMonth();
  if (month >= 2 && month <= 4) return 'Spring';
  if (month >= 5 && month <= 7) return 'Summer';
  if (month >= 8 && month <= 10) return 'Autumn';
  return 'Winter';
}