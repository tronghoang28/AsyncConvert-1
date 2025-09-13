import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { codeConversionRequestSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  // Code conversion endpoint
  app.post("/api/convert", async (req, res) => {
    try {
      console.log('Received conversion request:', {
        hasOriginalCode: !!req.body?.originalCode,
        filename: req.body?.filename,
        codeLength: req.body?.originalCode?.length || 0
      });

      // Validate request body
      const validatedRequest = codeConversionRequestSchema.parse(req.body);
      
      // Perform conversion
      const result = await storage.convertPythonCode(validatedRequest);
      
      console.log('Conversion completed:', {
        success: result.success,
        convertedFunctions: result.stats.convertedFunctions,
        successRate: result.stats.successRate,
        conversionTime: result.stats.conversionTime
      });
      
      res.json(result);
    } catch (error) {
      console.error('Conversion error details:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : 'No stack trace',
        type: typeof error,
        requestBody: req.body
      });
      
      if (error instanceof z.ZodError) {
        res.status(400).json({
          success: false,
          message: "Invalid request data",
          errors: error.errors.map(err => ({
            path: err.path.join('.'),
            message: err.message
          })),
          stats: {
            totalFunctions: 0,
            convertedFunctions: 0,
            successRate: 0,
            conversionTime: 0,
            issuesFound: 1
          }
        });
        return;
      }
      
      res.status(500).json({
        success: false,
        message: "Internal server error during conversion",
        stats: {
          totalFunctions: 0,
          convertedFunctions: 0,
          successRate: 0,
          conversionTime: 0,
          issuesFound: 1
        }
      });
    }
  });

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({ 
      status: "ok", 
      timestamp: new Date().toISOString(),
      service: "python-requests-converter"
    });
  });

  const httpServer = createServer(app);

  return httpServer;
}
