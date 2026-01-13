const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const protect = async (req, res, next) => {
  try {
    let token;
    
    // Get token from header or cookies
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies.token) {
      token = req.cookies.token;
    }

    if (!token) {
      return res.status(401).json({
        status: 'fail',
        message: 'Not authorized to access this route'
      });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Get user from database
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        name: true,
        type: true,
        status: true,
        emailVerified: true
      }
    });

    if (!user) {
      return res.status(401).json({
        status: 'fail',
        message: 'User no longer exists'
      });
    }

    if (user.status !== 'VERIFIED') {
      return res.status(403).json({
        status: 'fail',
        message: 'Account not verified or suspended'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      status: 'fail',
      message: 'Not authorized to access this route'
    });
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.type)) {
      return res.status(403).json({
        status: 'fail',
        message: 'You do not have permission to perform this action'
      });
    }
    next();
  };
};

const checkOwnership = (model, paramName = 'id') => {
  return async (req, res, next) => {
    try {
      const id = req.params[paramName];
      const userId = req.user.id;
      const userType = req.user.type;

      // Admin can access everything
      if (userType === 'ADMIN') {
        return next();
      }

      const record = await prisma[model].findUnique({
        where: { id },
        select: { farmerId: true, businessId: true }
      });

      if (!record) {
        return res.status(404).json({
          status: 'fail',
          message: `${model} not found`
        });
      }

      // Check if user is the owner
      if (record.farmerId !== userId && record.businessId !== userId) {
        return res.status(403).json({
          status: 'fail',
          message: 'You do not own this resource'
        });
      }

      next();
    } catch (error) {
      res.status(500).json({
        status: 'error',
        message: error.message
      });
    }
  };
};

module.exports = {
  protect,
  authorize,
  checkOwnership
};