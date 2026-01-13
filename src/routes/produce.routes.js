const express = require('express');
const router = express.Router();
const produceController = require('../controllers/produce.controller');
const { protect, authorize } = require('../middleware/auth');

// Public routes
router.get('/', produceController.getAllProduce);
router.get('/:id', produceController.getProduce);
router.get('/market/trends', produceController.getMarketTrends);
router.get('/market/predictions', produceController.getPricePredictions);

// Protected routes
router.use(protect);

// Farmer only routes
router.post('/', authorize('FARMER', 'ADMIN'), produceController.createProduce);
router.put('/:id', authorize('FARMER', 'ADMIN'), produceController.updateProduce);
router.delete('/:id', authorize('FARMER', 'ADMIN'), produceController.deleteProduce);

module.exports = router;