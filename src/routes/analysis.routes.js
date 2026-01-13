const express = require('express');
const router = express.Router();
const analysisController = require('../controllers/analysis.controller');
const { protect, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(protect);

// User analysis
router.get('/user-risk/:userId', authorize('ADMIN'), analysisController.getUserRiskAnalysis);
router.post('/analyze-content', analysisController.analyzeContent);
router.post('/analyze-chat', analysisController.analyzeChatMessage);

// Market analysis
router.get('/market-insights', analysisController.getMarketInsights);
router.get('/price-report/:produceId', analysisController.generatePriceReport);

// Admin only - scam statistics
router.get('/scam-statistics', authorize('ADMIN'), analysisController.getScamStatistics);

module.exports = router;