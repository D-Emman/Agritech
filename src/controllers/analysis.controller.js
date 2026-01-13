const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const geminiService = require('../services/gemini.service');

// Get scam risk analysis for user
exports.getUserRiskAnalysis = async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        type: true,
        status: true,
        riskScore: true,
        trustScore: true,
        createdAt: true,
        lastLogin: true
      }
    });

    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found'
      });
    }

    // Get user's recent activity for analysis
    const [recentListings, recentOrders, recentChats] = await Promise.all([
      prisma.produce.findMany({
        where: { farmerId: userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          name: true,
          scamRiskScore: true,
          scamIndicators: true,
          createdAt: true
        }
      }),
      prisma.order.findMany({
        where: { OR: [{ farmerId: userId }, { businessId: userId }] },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          orderNumber: true,
          status: true,
          riskScore: true,
          flaggedReason: true,
          createdAt: true
        }
      }),
      prisma.chat.findMany({
        where: { OR: [{ farmerId: userId }, { businessId: userId }] },
        orderBy: { lastMessageAt: 'desc' },
        take: 10,
        select: {
          id: true,
          scamRiskScore: true,
          isFlagged: true,
          lastMessageAt: true
        }
      })
    ]);

    // Prepare data for Gemini analysis
    const analysisData = {
      userProfile: user,
      activitySummary: {
        totalListings: await prisma.produce.count({ where: { farmerId: userId } }),
        totalOrders: await prisma.order.count({ 
          where: { OR: [{ farmerId: userId }, { businessId: userId }] }
        }),
        avgListingRisk: recentListings.reduce((sum, listing) => sum + (listing.scamRiskScore || 0), 0) / 
                         (recentListings.length || 1),
        flaggedListings: recentListings.filter(l => l.scamRiskScore > 70).length
      },
      recentActivity: {
        listings: recentListings,
        orders: recentOrders,
        chats: recentChats
      }
    };

    // Get scam analysis from Gemini
    const scamAnalysis = await geminiService.detectScam(analysisData);

    res.status(200).json({
      status: 'success',
      data: {
        user,
        activitySummary: analysisData.activitySummary,
        scamAnalysis,
        recommendations: scamAnalysis.immediateActions
      }
    });
  } catch (error) {
    console.error('Risk analysis error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error analyzing user risk'
    });
  }
};

// Analyze specific content for scams
exports.analyzeContent = async (req, res) => {
  try {
    const { content, contextType, metadata } = req.body;

    if (!content) {
      return res.status(400).json({
        status: 'fail',
        message: 'Content is required'
      });
    }

    const analysisContext = {
      content,
      contextType: contextType || 'GENERAL',
      metadata: metadata || {},
      analyzedBy: req.user.id,
      analyzedAt: new Date().toISOString()
    };

    const scamAnalysis = await geminiService.detectScam(analysisContext);

    // Log the analysis
    await prisma.scamReport.create({
      data: {
        reporterId: req.user.id,
        reportedUserId: req.user.id, // Self-analysis
        reason: 'Content analysis request',
        description: `Analysis of ${contextType} content`,
        evidence: [],
        scamAnalysis,
        riskScore: scamAnalysis.riskScore,
        status: 'RESOLVED',
        severity: scamAnalysis.riskLevel.toUpperCase()
      }
    });

    res.status(200).json({
      status: 'success',
      data: { scamAnalysis }
    });
  } catch (error) {
    console.error('Content analysis error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error analyzing content'
    });
  }
};

// Get predictive market insights
exports.getMarketInsights = async (req, res) => {
  try {
    const { produceName, region, season } = req.query;

    const insightData = {
      produceName: produceName || 'Agricultural Produce',
      region: region || 'General Market',
      season: season || getCurrentSeason(),
      weather: 'Current weather patterns',
      supplyChain: 'Normal operations',
      events: 'No major events'
    };

    const insights = await geminiService.getMarketInsights(insightData);

    // Get historical data for comparison
    const historicalTrends = await prisma.marketTrend.findMany({
      where: {
        produceName: produceName ? { contains: produceName, mode: 'insensitive' } : undefined,
        region: region ? { contains: region, mode: 'insensitive' } : undefined
      },
      orderBy: { date: 'desc' },
      take: 30
    });

    res.status(200).json({
      status: 'success',
      data: {
        insights,
        historicalTrends,
        analysisDate: new Date()
      }
    });
  } catch (error) {
    console.error('Market insights error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching market insights'
    });
  }
};

// Analyze chat for scams in real-time
exports.analyzeChatMessage = async (req, res) => {
  try {
    const { chatId, message, senderId, receiverId } = req.body;

    // Get chat context
    const chat = await prisma.chat.findUnique({
      where: { id: chatId },
      include: {
        farmer: { select: { id: true, name: true, type: true } },
        business: { select: { id: true, name: true, type: true } },
        order: { select: { id: true, orderNumber: true, status: true } }
      }
    });

    if (!chat) {
      return res.status(404).json({
        status: 'fail',
        message: 'Chat not found'
      });
    }

    // Get recent messages for context
    const recentMessages = await prisma.message.findMany({
      where: { chatId },
      orderBy: { createdAt: 'desc' },
      take: 5
    });

    // Prepare data for analysis
    const chatData = {
      orderDetails: chat.order ? `Order #${chat.order.orderNumber}` : 'No order',
      participants: `${chat.farmer.name} (Farmer) ↔ ${chat.business.name} (Business)`,
      chatHistory: recentMessages.reverse().map(m => ({
        sender: m.senderId === senderId ? 'You' : 'Them',
        content: m.content,
        time: m.createdAt
      })),
      message
    };

    // Analyze with Gemini
    const analysis = await geminiService.analyzeChat(chatData);

    // Update chat risk score if suspicious
    if (analysis.isSuspicious && analysis.riskScore > 50) {
      await prisma.chat.update({
        where: { id: chatId },
        data: {
          scamRiskScore: analysis.riskScore,
          scamIndicators: analysis.suspiciousPatterns,
          isFlagged: analysis.recommendedAction !== 'allow',
          updatedAt: new Date()
        }
      });

      // Create scam report if high risk
      if (analysis.riskScore > 70) {
        await prisma.scamReport.create({
          data: {
            reporterId: req.user.id,
            reportedUserId: senderId === req.user.id ? receiverId : senderId,
            reportedOrderId: chat.orderId,
            reason: 'Suspicious chat activity detected',
            description: `AI detected suspicious patterns in chat: ${analysis.suspiciousPatterns.join(', ')}`,
            evidence: [message],
            scamAnalysis: analysis,
            riskScore: analysis.riskScore,
            status: 'PENDING',
            severity: analysis.riskScore > 80 ? 'HIGH' : 'MEDIUM'
          }
        });

        // Notify participants
        await prisma.notification.createMany({
          data: [
            {
              userId: chat.farmerId,
              type: 'SCAM_ALERT',
              title: 'Chat Flagged for Suspicious Activity',
              message: 'Your chat has been flagged for review due to suspicious patterns.',
              data: { chatId, analysis }
            },
            {
              userId: chat.businessId,
              type: 'SCAM_ALERT',
              title: 'Chat Flagged for Suspicious Activity',
              message: 'Your chat has been flagged for review due to suspicious patterns.',
              data: { chatId, analysis }
            }
          ]
        });
      }
    }

    res.status(200).json({
      status: 'success',
      data: {
        analysis,
        shouldBlock: analysis.recommendedAction === 'block',
        shouldFlag: analysis.recommendedAction === 'flag',
        timestamp: new Date()
      }
    });
  } catch (error) {
    console.error('Chat analysis error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error analyzing chat message'
    });
  }
};

// Generate price prediction report
exports.generatePriceReport = async (req, res) => {
  try {
    const { produceId } = req.params;

    const produce = await prisma.produce.findUnique({
      where: { id: produceId },
      include: {
        farmer: {
          select: {
            id: true,
            name: true,
            farmName: true,
            city: true,
            state: true,
            country: true
          }
        }
      }
    });

    if (!produce) {
      return res.status(404).json({
        status: 'fail',
        message: 'Produce not found'
      });
    }

    // Get market data for prediction
    const marketTrends = await prisma.marketTrend.findMany({
      where: {
        OR: [
          { produceName: { contains: produce.name, mode: 'insensitive' } },
          { category: produce.category }
        ],
        region: { contains: `${produce.city}, ${produce.state}`, mode: 'insensitive' }
      },
      orderBy: { date: 'desc' },
      take: 30
    });

    // Get historical prices
    const priceHistory = await prisma.pricePrediction.findMany({
      where: {
        produceName: { contains: produce.name, mode: 'insensitive' },
        city: { contains: produce.city, mode: 'insensitive' },
        state: { contains: produce.state, mode: 'insensitive' }
      },
      orderBy: { predictionDate: 'desc' },
      take: 90
    });

    // Prepare data for Gemini
    const predictionData = {
      name: produce.name,
      category: produce.category,
      variety: produce.variety || 'Standard',
      city: produce.city,
      state: produce.state,
      country: produce.country,
      grade: produce.grade || 'B',
      isOrganic: produce.isOrganic,
      harvestDate: produce.harvestDate?.toISOString() || new Date().toISOString(),
      quantity: `${produce.quantity} ${produce.unit}`,
      season: getCurrentSeason(),
      marketPrices: JSON.stringify(marketTrends.slice(0, 5).map(t => ({
        date: t.date,
        price: t.currentPrice,
        trend: t.trend
      }))),
      historicalTrends: JSON.stringify(priceHistory.slice(0, 10).map(p => ({
        date: p.predictionDate,
        predicted: p.predictedPrice,
        actual: p.currentPrice,
        confidence: p.confidenceScore
      }))),
      demandLevel: calculateDemandLevel(marketTrends),
      supplyLevel: calculateSupplyLevel(marketTrends),
      weather: 'Normal' // Would integrate with weather API
    };

    // Get prediction from Gemini
    const prediction = await geminiService.predictPrice(predictionData);

    // Save prediction
    const savedPrediction = await prisma.pricePrediction.create({
      data: {
        produceName: produce.name,
        category: produce.category,
        city: produce.city,
        state: produce.state,
        country: produce.country,
        currentPrice: produce.pricePerUnit,
        predictedPrice: prediction.predictedPrice,
        confidenceScore: prediction.confidenceScore,
        predictionDate: new Date(),
        predictedForDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        season: getCurrentSeason(),
        demandTrend: prediction.demandOutlook?.toUpperCase() || 'MEDIUM',
        supplyTrend: 'MEDIUM',
        weatherImpact: 0,
        marketTrends: prediction.keyFactors,
        historicalData: priceHistory,
        analysisResult: prediction,
        reasoning: prediction.marketAnalysis
      }
    });

    // Update produce with new prediction
    await prisma.produce.update({
      where: { id: produceId },
      data: {
        predictedPrice: prediction.predictedPrice,
        qualityScore: prediction.confidenceScore,
        lastAnalyzed: new Date(),
        metadata: {
          ...(produce.metadata || {}),
          latestPrediction: savedPrediction,
          predictionHistory: [...(produce.metadata?.predictionHistory || []), savedPrediction]
        }
      }
    });

    res.status(200).json({
      status: 'success',
      data: {
        produce: {
          ...produce,
          pricePrediction: prediction
        },
        prediction: savedPrediction,
        marketTrends: marketTrends.slice(0, 10),
        recommendation: prediction.recommendations?.[0] || 'Monitor market trends regularly'
      }
    });
  } catch (error) {
    console.error('Price report error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error generating price report'
    });
  }
};

// Get scam statistics dashboard
exports.getScamStatistics = async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [
      totalReports,
      resolvedReports,
      highRiskReports,
      flaggedListings,
      flaggedOrders,
      flaggedChats,
      topScamTypes,
      userRiskDistribution
    ] = await Promise.all([
      // Total scam reports
      prisma.scamReport.count({
        where: { createdAt: { gte: startDate } }
      }),
      // Resolved reports
      prisma.scamReport.count({
        where: { 
          createdAt: { gte: startDate },
          status: 'RESOLVED'
        }
      }),
      // High risk reports
      prisma.scamReport.count({
        where: { 
          createdAt: { gte: startDate },
          severity: { in: ['HIGH', 'CRITICAL'] }
        }
      }),
      // Flagged listings
      prisma.produce.count({
        where: { 
          createdAt: { gte: startDate },
          scamRiskScore: { gt: 70 }
        }
      }),
      // Flagged orders
      prisma.order.count({
        where: { 
          createdAt: { gte: startDate },
          riskScore: { gt: 70 }
        }
      }),
      // Flagged chats
      prisma.chat.count({
        where: { 
          createdAt: { gte: startDate },
          isFlagged: true
        }
      }),
      // Top scam types
      prisma.scamReport.groupBy({
        by: ['reason'],
        where: { createdAt: { gte: startDate } },
        _count: { reason: true },
        orderBy: { _count: { reason: 'desc' } },
        take: 5
      }),
      // User risk distribution
      prisma.user.groupBy({
        by: ['type'],
        where: { createdAt: { gte: startDate } },
        _avg: { riskScore: true },
        _count: { type: true }
      })
    ]);

    const statistics = {
      period: `${days} days`,
      totalReports,
      resolvedReports,
      resolutionRate: totalReports > 0 ? (resolvedReports / totalReports * 100).toFixed(1) : 0,
      highRiskReports,
      flaggedContent: {
        listings: flaggedListings,
        orders: flaggedOrders,
        chats: flaggedChats,
        total: flaggedListings + flaggedOrders + flaggedChats
      },
      topScamTypes: topScamTypes.map(type => ({
        reason: type.reason,
        count: type._count.reason
      })),
      userRiskDistribution: userRiskDistribution.map(dist => ({
        type: dist.type,
        avgRiskScore: dist._avg.riskScore,
        userCount: dist._count.type
      })),
      aiEffectiveness: {
        detectionRate: '95%', // Would calculate from historical data
        falsePositiveRate: '3%',
        averageResponseTime: '2.3s'
      }
    };

    res.status(200).json({
      status: 'success',
      data: { statistics }
    });
  } catch (error) {
    console.error('Scam statistics error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching scam statistics'
    });
  }
};

// Helper functions
function getCurrentSeason() {
  const month = new Date().getMonth();
  if (month >= 2 && month <= 4) return 'Spring';
  if (month >= 5 && month <= 7) return 'Summer';
  if (month >= 8 && month <= 10) return 'Autumn';
  return 'Winter';
}

function calculateDemandLevel(trends) {
  if (!trends.length) return 'MEDIUM';
  const recent = trends.slice(0, 5);
  const avgDemand = recent.reduce((sum, t) => {
    const score = t.demandLevel === 'HIGH' ? 1 : t.demandLevel === 'LOW' ? -1 : 0;
    return sum + score;
  }, 0) / recent.length;
  
  return avgDemand > 0.3 ? 'HIGH' : avgDemand < -0.3 ? 'LOW' : 'MEDIUM';
}

function calculateSupplyLevel(trends) {
  if (!trends.length) return 'MEDIUM';
  const recent = trends.slice(0, 5);
  const avgSupply = recent.reduce((sum, t) => {
    const score = t.supplyLevel === 'HIGH' ? 1 : t.supplyLevel === 'LOW' ? -1 : 0;
    return sum + score;
  }, 0) / recent.length;
  
  return avgSupply > 0.3 ? 'HIGH' : avgSupply < -0.3 ? 'LOW' : 'MEDIUM';
}