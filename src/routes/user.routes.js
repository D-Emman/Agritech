const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const { protect, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(protect);

// User management
router.get('/farmers', userController.getFarmers);
router.get('/businesses', userController.getBusinesses);
router.get('/:id', userController.getUser);
router.put('/:id', authorize('ADMIN'), userController.updateUserStatus);

// Admin only routes
router.get('/', authorize('ADMIN'), userController.getAllUsers);
router.delete('/:id', authorize('ADMIN'), userController.deleteUser);

module.exports = router;