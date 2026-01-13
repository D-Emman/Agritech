const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  // Clear existing data
  await prisma.notification.deleteMany();
  await prisma.message.deleteMany();
  await prisma.chat.deleteMany();
  await prisma.review.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.produce.deleteMany();
  await prisma.pricePrediction.deleteMany();
  await prisma.marketTrend.deleteMany();
  await prisma.scamReport.deleteMany();
  await prisma.user.deleteMany();

  console.log('🗑️  Cleared existing data');

  // Create admin user
  const adminPassword = await bcrypt.hash('admin123', 12);
  const admin = await prisma.user.create({
    data: {
      email: 'admin@agrimarket.com',
      password: adminPassword,
      name: 'Admin User',
      phone: '+1234567890',
      type: 'ADMIN',
      status: 'VERIFIED',
      emailVerified: true,
      city: 'Ikeja',
      state: 'Lagos',
      country: 'Nigeria',
      address: 'Admin Address',
      trustScore: 100
    }
  });

  // In the user creation part of the seeder, update it to:
const user = await prisma.user.create({
  data: {
    email: data.email,
    password,
    name: data.name,
    phone: data.phone,
    type: 'FARMER',
    status: 'VERIFIED',
    emailVerified: true,
    farmName: data.farmName,
    farmLocation: data.farmLocation,
    farmSize: data.farmSize,
    certification: data.certification,
    yearsOfExperience: data.yearsOfExperience,
    city: data.city,
    state: data.state,
    country: data.country,
    address: data.farmLocation,
    trustScore: 95 + Math.floor(Math.random() * 5)
  }
});

  // Create farmers
  const farmers = [];
  const farmerData = [
    {
      email: 'ramesh.farmer@example.com',
      name: 'Ramesh Patel',
      phone: '+919876543210',
      farmName: 'Patel Organic Farm',
      farmLocation: 'Village Road, Anand',
      farmSize: 25,
      certification: 'Organic Certified',
      yearsOfExperience: 15,
      city: 'Anand',
      state: 'Gujarat',
      country: 'India'
    },
    {
      email: 'suresh.farmer@example.com',
      name: 'Suresh Reddy',
      phone: '+919876543211',
      farmName: 'Reddy Farms',
      farmLocation: 'Outskirts, Chittoor',
      farmSize: 50,
      certification: 'FairTrade',
      yearsOfExperience: 20,
      city: 'Chittoor',
      state: 'Andhra Pradesh',
      country: 'India'
    },
    {
      email: 'anita.farmer@example.com',
      name: 'Anita Sharma',
      phone: '+919876543212',
      farmName: 'Sharma Green Farms',
      farmLocation: 'Rural Area, Ludhiana',
      farmSize: 15,
      certification: 'Organic',
      yearsOfExperience: 8,
      city: 'Ludhiana',
      state: 'Punjab',
      country: 'India'
    }
  ];

  for (const data of farmerData) {
    const password = await bcrypt.hash('farmer123', 12);
    const farmer = await prisma.user.create({
      data: {
        email: data.email,
        password,
        name: data.name,
        phone: data.phone,
        type: 'FARMER',
        status: 'VERIFIED',
        emailVerified: true,
        farmName: data.farmName,
        farmLocation: data.farmLocation,
        farmSize: data.farmSize,
        certification: data.certification,
        yearsOfExperience: data.yearsOfExperience,
        city: data.city,
        state: data.state,
        country: data.country,
        address: data.farmLocation,
        trustScore: 95 + Math.floor(Math.random() * 5)
      }
    });
    farmers.push(farmer);
  }

  // Create businesses
  const businesses = [];
  const businessData = [
    {
      email: 'bigbazaar@example.com',
      name: 'Rajesh Kumar',
      phone: '+919876543213',
      businessName: 'Big Bazaar Retail',
      businessType: 'Supermarket Chain',
      businessAddress: 'MG Road, Bangalore',
      taxId: 'TAX123456',
      licenseNumber: 'LIC789012',
      city: 'Bangalore',
      state: 'Karnataka',
      country: 'India'
    },
    {
      email: 'restaurant@example.com',
      name: 'Priya Singh',
      phone: '+919876543214',
      businessName: 'Green Leaf Restaurant',
      businessType: 'Restaurant',
      businessAddress: 'Commercial Street, Mumbai',
      taxId: 'TAX789012',
      licenseNumber: 'LIC345678',
      city: 'Mumbai',
      state: 'Maharashtra',
      country: 'India'
    },
    {
      email: 'export@example.com',
      name: 'Amit Jain',
      phone: '+919876543215',
      businessName: 'Jain Exports Ltd',
      businessType: 'Export Company',
      businessAddress: 'Industrial Area, Delhi',
      taxId: 'TAX901234',
      licenseNumber: 'LIC567890',
      city: 'Delhi',
      state: 'Delhi',
      country: 'India'
    }
  ];

  for (const data of businessData) {
    const password = await bcrypt.hash('business123', 12);
    const business = await prisma.user.create({
      data: {
        email: data.email,
        password,
        name: data.name,
        phone: data.phone,
        type: 'BUSINESS',
        status: 'VERIFIED',
        emailVerified: true,
        businessName: data.businessName,
        businessType: data.businessType,
        businessAddress: data.businessAddress,
        taxId: data.taxId,
        licenseNumber: data.licenseNumber,
        city: data.city,
        state: data.state,
        country: data.country,
        address: data.businessAddress,
        trustScore: 90 + Math.floor(Math.random() * 10)
      }
    });
    businesses.push(business);
  }

  console.log(`✅ Created ${farmers.length} farmers and ${businesses.length} businesses`);

  // Create produce listings
  const produceCategories = ['VEGETABLES', 'FRUITS', 'GRAINS', 'DAIRY', 'SPICES'];
  const produceNames = [
    'Tomatoes', 'Potatoes', 'Onions', 'Carrots', 'Cauliflower',
    'Mangoes', 'Bananas', 'Apples', 'Oranges', 'Grapes',
    'Rice', 'Wheat', 'Corn', 'Millet', 'Barley',
    'Milk', 'Butter', 'Cheese', 'Yogurt', 'Paneer',
    'Turmeric', 'Cumin', 'Coriander', 'Chili', 'Pepper'
  ];

  const produceListings = [];
  for (let i = 0; i < 20; i++) {
    const farmer = farmers[Math.floor(Math.random() * farmers.length)];
    const category = produceCategories[Math.floor(Math.random() * produceCategories.length)];
    const name = produceNames[Math.floor(Math.random() * produceNames.length)];
    
    const produce = await prisma.produce.create({
      data: {
        name,
        description: `Fresh ${name.toLowerCase()} from ${farmer.farmName}. Grown using sustainable farming practices.`,
        category,
        variety: ['Organic', 'Hybrid', 'Heirloom'][Math.floor(Math.random() * 3)],
        quantity: 100 + Math.floor(Math.random() * 900),
        unit: 'kg',
        pricePerUnit: 20 + Math.random() * 80,
        availableFrom: new Date(),
        availableTo: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        isOrganic: Math.random() > 0.5,
        isFresh: true,
        harvestDate: new Date(Date.now() - Math.floor(Math.random() * 7) * 24 * 60 * 60 * 1000),
        grade: ['A', 'B', 'C'][Math.floor(Math.random() * 3)],
        images: [`https://source.unsplash.com/400x300/?${name.toLowerCase()},agriculture`],
        farmLocation: farmer.farmLocation,
        city: farmer.city,
        state: farmer.state,
        country: farmer.country,
        farmerId: farmer.id,
        qualityScore: 70 + Math.random() * 30,
        predictedPrice: 30 + Math.random() * 70,
        scamRiskScore: Math.random() * 30,
        scamIndicators: [],
        isAvailable: true,
        isVerified: true
      }
    });
    produceListings.push(produce);
  }

  console.log(`✅ Created ${produceListings.length} produce listings`);

  // Create market trends
  for (let i = 0; i < 30; i++) {
    const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const name = produceNames[Math.floor(Math.random() * produceNames.length)];
    const category = produceCategories[Math.floor(Math.random() * produceCategories.length)];
    
    await prisma.marketTrend.create({
      data: {
        produceName: name,
        category,
        region: 'India',
        currentPrice: 30 + Math.random() * 70,
        avgPrice: 35 + Math.random() * 65,
        minPrice: 25 + Math.random() * 20,
        maxPrice: 70 + Math.random() * 30,
        priceChange: -5 + Math.random() * 10,
        demandLevel: ['HIGH', 'MEDIUM', 'LOW'][Math.floor(Math.random() * 3)],
        supplyLevel: ['HIGH', 'MEDIUM', 'LOW'][Math.floor(Math.random() * 3)],
        trend: ['UP', 'DOWN', 'STABLE'][Math.floor(Math.random() * 3)],
        factors: ['Seasonal demand', 'Weather conditions', 'Supply chain'],
        date
      }
    });
  }

  console.log('✅ Created market trends data');

  // Create orders
  for (let i = 0; i < 10; i++) {
    const farmer = farmers[Math.floor(Math.random() * farmers.length)];
    const business = businesses[Math.floor(Math.random() * businesses.length)];
    const produce = produceListings[Math.floor(Math.random() * produceListings.length)];
    
    const order = await prisma.order.create({
      data: {
        orderNumber: `ORD${1000 + i}`,
        status: ['PENDING', 'CONFIRMED', 'PROCESSING', 'DELIVERED'][Math.floor(Math.random() * 4)],
        paymentStatus: ['PENDING', 'COMPLETED'][Math.floor(Math.random() * 2)],
        farmerId: farmer.id,
        businessId: business.id,
        totalAmount: produce.pricePerUnit * 50,
        taxAmount: produce.pricePerUnit * 50 * 0.18,
        shippingAmount: 200,
        discountAmount: 0,
        finalAmount: produce.pricePerUnit * 50 * 1.18 + 200,
        deliveryAddress: business.address,
        deliveryCity: business.city,
        deliveryState: business.state,
        deliveryCountry: business.country,
        deliveryNotes: 'Handle with care',
        estimatedDelivery: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        riskScore: Math.random() * 20,
        requiresReview: false
      }
    });

    // Create order item
    await prisma.orderItem.create({
      data: {
        orderId: order.id,
        produceId: produce.id,
        quantity: 50,
        unitPrice: produce.pricePerUnit,
        totalPrice: produce.pricePerUnit * 50
      }
    });

    // Create review for delivered orders
    if (order.status === 'DELIVERED') {
      await prisma.review.create({
        data: {
          rating: 3 + Math.floor(Math.random() * 3),
          comment: ['Great quality!', 'Good service', 'Will order again'][Math.floor(Math.random() * 3)],
          orderId: order.id,
          reviewerId: business.id,
          reviewedUserId: farmer.id,
          produceId: produce.id,
          isVerified: true
        }
      });
    }
  }

  console.log('✅ Created orders and reviews');

  // Create scam reports (for testing)
  await prisma.scamReport.create({
    data: {
      reporterId: businesses[0].id,
      reportedUserId: farmers[0].id,
      reason: 'Suspicious pricing',
      description: 'Price seems too low for organic produce',
      evidence: [],
      status: 'PENDING',
      severity: 'MEDIUM',
      riskScore: 65
    }
  });

  console.log('✅ Created sample scam report');

  console.log('🎉 Database seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });