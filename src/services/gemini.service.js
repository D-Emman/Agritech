const { GoogleGenerativeAI } = require('@google/generative-ai');

class GeminiService {
  constructor() {
    this.apiKey = process.env.GEMINI_API_KEY;
    this.modelName = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
    
    if (!this.apiKey) {
      throw new Error('GEMINI_API_KEY is not set in environment variables');
    }
    
    this.genAI = new GoogleGenerativeAI(this.apiKey);
    this.model = this.genAI.getGenerativeModel({ model: this.modelName });
    
    this.prompts = {
      pricePrediction: `
        You are an agricultural market expert. Analyze the following produce data and predict the optimal price.
        
        PRODUCE DETAILS:
        Name: {name}
        Category: {category}
        Variety: {variety}
        Location: {city}, {state}, {country}
        Quality Grade: {grade}
        Is Organic: {isOrganic}
        Harvest Date: {harvestDate}
        Quantity Available: {quantity} {unit}
        
        MARKET CONTEXT:
        Season: {season}
        Recent Market Prices: {marketPrices}
        Historical Trends: {historicalTrends}
        Local Demand: {demandLevel}
        Supply Level: {supplyLevel}
        Weather Conditions: {weather}
        
        TASKS:
        1. Predict optimal price per {unit} (considering quality, demand, season)
        2. Provide price range (minimum-maximum)
        3. Confidence score (0-100%)
        4. Key factors influencing price
        5. Recommended pricing strategy
        
        Return JSON response:
        {
          "predictedPrice": number,
          "priceRange": { "min": number, "max": number },
          "confidenceScore": number,
          "marketAnalysis": string,
          "keyFactors": string[],
          "recommendations": string[],
          "seasonalTrend": "up" | "down" | "stable",
          "predictionValidityDays": number
        }
      `,
      
      scamDetection: `
        You are a fraud detection specialist for agricultural marketplace.
        Analyze the following listing/order/chat for potential scams.
        
        CONTEXT TO ANALYZE:
        {context}
        
        SPECIFIC RED FLAGS TO CHECK:
        1. Price manipulation (too low/high)
        2. Fake product descriptions
        3. Suspicious contact information
        4. Urgency pressure tactics
        5. Payment outside platform requests
        6. Location inconsistencies
        7. New user with high-value listings
        8. Copy-paste descriptions
        9. Fake certifications/claims
        
        Return JSON response:
        {
          "isPotentialScam": boolean,
          "riskScore": number (0-100),
          "riskLevel": "low" | "medium" | "high" | "critical",
          "detectedRedFlags": string[],
          "confidence": number (0-100),
          "scamType": string | null,
          "explanation": string,
          "immediateActions": string[],
          "verificationSuggestions": string[]
        }
      `,
      
      chatAnalysis: `
        Analyze this agricultural marketplace chat for suspicious activity:
        
        CHAT CONTEXT:
        Order: {orderDetails}
        Participants: {participants}
        Chat History: {chatHistory}
        
        CURRENT MESSAGE:
        {message}
        
        Analyze for:
        1. Payment outside platform requests
        2. Personal information fishing
        3. Urgency/panic language
        4. Price renegotiation scams
        5. Fake delivery claims
        6. Identity theft attempts
        
        Return JSON:
        {
          "isSuspicious": boolean,
          "riskScore": number,
          "suspiciousPatterns": string[],
          "sentiment": "normal" | "urgent" | "aggressive" | "manipulative",
          "recommendedAction": "allow" | "flag" | "block" | "alert_admin",
          "analysis": string
        }
      `,
      
      marketInsights: `
        Provide agricultural market insights for {produceName} in {region}.
        
        Current Context:
        - Season: {season}
        - Weather: {weather}
        - Supply Chain Status: {supplyChain}
        - Recent Events: {events}
        
        Provide analysis:
        {
          "marketTrend": "bullish" | "bearish" | "neutral",
          "demandOutlook": "high" | "medium" | "low",
          "priceForecast": "increasing" | "decreasing" | "stable",
          "keyDrivers": string[],
          "risks": string[],
          "opportunities": string[],
          "recommendation": string
        }
      `,
      
      qualityAssessment: `
        Assess produce quality based on description:
        
        Produce: {produceName}
        Description: {description}
        Images Analysis: {imageAnalysis}
        Grade Claimed: {claimedGrade}
        
        Provide quality assessment:
        {
          "qualityScore": number (0-100),
          "actualGrade": "A" | "B" | "C" | "unknown",
          "qualityIndicators": string[],
          "concerns": string[],
          "verificationNeeded": boolean,
          "suggestedImprovements": string[]
        }
      `
    };
  }

  async generateContent(prompt, context = {}) {
    try {
      // Replace placeholders in prompt
      let formattedPrompt = prompt;
      Object.keys(context).forEach(key => {
        formattedPrompt = formattedPrompt.replace(new RegExp(`{${key}}`, 'g'), context[key]);
      });

      const result = await this.model.generateContent(formattedPrompt);
      const response = await result.response;
      const text = response.text();

      // Extract JSON from response
      const jsonMatch = text.match(/```json\n([\s\S]*?)\n```/) || text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const jsonStr = jsonMatch[0].replace(/```json\n|\n```/g, '');
        return JSON.parse(jsonStr);
      }

      return { rawResponse: text, parsed: false };
    } catch (error) {
      console.error('Gemini API Error:', error);
      throw new Error(`Gemini service error: ${error.message}`);
    }
  }

  async predictPrice(produceData) {
    try {
      const prediction = await this.generateContent(
        this.prompts.pricePrediction,
        produceData
      );
      return prediction;
    } catch (error) {
      console.error('Price prediction error:', error);
      return this.getFallbackPrediction(produceData);
    }
  }

  async detectScam(context) {
    try {
      const detection = await this.generateContent(
        this.prompts.scamDetection,
        { context: JSON.stringify(context, null, 2) }
      );
      return detection;
    } catch (error) {
      console.error('Scam detection error:', error);
      return {
        isPotentialScam: false,
        riskScore: 0,
        riskLevel: 'low',
        detectedRedFlags: [],
        confidence: 0,
        scamType: null,
        explanation: 'Analysis failed',
        immediateActions: ['Review manually'],
        verificationSuggestions: []
      };
    }
  }

  async analyzeChat(chatData) {
    try {
      const analysis = await this.generateContent(
        this.prompts.chatAnalysis,
        chatData
      );
      return analysis;
    } catch (error) {
      console.error('Chat analysis error:', error);
      return {
        isSuspicious: false,
        riskScore: 0,
        suspiciousPatterns: [],
        sentiment: 'normal',
        recommendedAction: 'allow',
        analysis: 'Analysis failed'
      };
    }
  }

  async getMarketInsights(insightData) {
    try {
      const insights = await this.generateContent(
        this.prompts.marketInsights,
        insightData
      );
      return insights;
    } catch (error) {
      console.error('Market insights error:', error);
      return this.getFallbackInsights(insightData);
    }
  }

  async assessQuality(assessmentData) {
    try {
      const assessment = await this.generateContent(
        this.prompts.qualityAssessment,
        assessmentData
      );
      return assessment;
    } catch (error) {
      console.error('Quality assessment error:', error);
      return {
        qualityScore: 50,
        actualGrade: 'unknown',
        qualityIndicators: [],
        concerns: ['Unable to assess'],
        verificationNeeded: true,
        suggestedImprovements: []
      };
    }
  }

  getFallbackPrediction(produceData) {
    // Simple fallback based on category averages
    const categoryAverages = {
      VEGETABLES: 2.5,
      FRUITS: 3.5,
      GRAINS: 1.8,
      DAIRY: 4.2,
      POULTRY: 5.0,
      LIVESTOCK: 8.0,
      FISHERY: 6.5,
      SPICES: 10.0,
      OTHER: 3.0
    };

    const basePrice = categoryAverages[produceData.category] || 3.0;
    const predictedPrice = produceData.isOrganic ? basePrice * 1.3 : basePrice;

    return {
      predictedPrice,
      priceRange: { min: predictedPrice * 0.8, max: predictedPrice * 1.2 },
      confidenceScore: 50,
      marketAnalysis: 'Fallback prediction using category averages',
      keyFactors: ['Category average', 'Organic premium'],
      recommendations: ['Check local market prices'],
      seasonalTrend: 'stable',
      predictionValidityDays: 7
    };
  }

  getFallbackInsights(insightData) {
    return {
      marketTrend: 'neutral',
      demandOutlook: 'medium',
      priceForecast: 'stable',
      keyDrivers: ['Seasonal availability'],
      risks: ['Price volatility'],
      opportunities: ['Local demand'],
      recommendation: 'Monitor local market trends'
    };
  }
}

module.exports = new GeminiService();